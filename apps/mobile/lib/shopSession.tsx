import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { money, isCurrencyCode, type Money, type CurrencyCode } from '@hauliday/money';
import { localDateISO } from './observations';

const STORAGE_KEY = 'hauliday.shopsession.v1';
/** Baskets from shops you've left, so a trip-wide minimum (TH) can add them up. */
const ARCHIVE_KEY = 'hauliday.baskets.v1';

export interface ArchivedItem {
  marketCode: string;
  currency: string;
  shelfMinor: string;
  day: string;
}

/** One scanned item in this shop. Money as a minor-unit string (bigint doesn't JSON). */
export interface BasketItem {
  variantId: string;
  name: string;
  shelfMinor: string;
  currency: string;
  /** Local shelf date — the tax-free meter counts per shop per day. */
  day: string;
  /** Queue id of the shared observation, if one was shared. */
  obsLocalId: string | null;
  addedAt: string;
}

/**
 * Where the user is shopping right now (Iteration 1). Everything an observation
 * needs about the store, captured once instead of per scan. The store itself is
 * still resolved at sync time by the queue — offline-first (#6).
 */
export interface ShopSession {
  /** Market the shop is in (country cluster code) and its city slug (D-036). */
  marketCode: string;
  cityId: string;
  currency: string;
  channel: 'in_store';
  retailerId?: string;
  retailerName: string; // chain, for display and for free-text create at sync
  placeId?: string;
  placeName?: string;
  placeAddress?: string;
  placeLat?: number;
  placeLng?: number;
  storeName?: string; // free-text fallback
  storeArea?: string;
  startedAt: string;
  basket: BasketItem[];
}

export type ShopSessionStart = Omit<ShopSession, 'startedAt' | 'basket' | 'channel'>;

interface ShopSessionState {
  shop: ShopSession | null;
  start: (s: ShopSessionStart) => void;
  end: () => void;
  addToBasket: (item: Omit<BasketItem, 'day' | 'addedAt'>) => void;
  removeFromBasket: (variantId: string) => void;
  setObsLocalId: (variantId: string, localId: string | null) => void;
  /** Today's basket total at this shop, for the tax-free meter. Null if empty/unknown currency. */
  todayTotal: Money | null;
  /** Everything basketed in this market between two dates (inclusive), all shops. */
  spendBetween: (marketCode: string, from: string, to: string) => Money | null;
  /** Display label: "Boots · Siam Paragon". */
  label: string | null;
}

const Ctx = createContext<ShopSessionState | null>(null);

export function ShopSessionProvider({ children }: { children: ReactNode }) {
  const [shop, setShop] = useState<ShopSession | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [archive, setArchive] = useState<ArchivedItem[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(ARCHIVE_KEY)
      .then((raw) => raw && setArchive(JSON.parse(raw) as ArchivedItem[]))
      .catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setShop(JSON.parse(raw) as ShopSession);
      })
      .catch(() => {})
      .finally(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (shop) void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(shop));
    else void AsyncStorage.removeItem(STORAGE_KEY);
  }, [shop, hydrated]);

  const value = useMemo<ShopSessionState>(() => {
    const today = localDateISO();
    let todayTotal: Money | null = null;
    if (shop && isCurrencyCode(shop.currency)) {
      const cur: CurrencyCode = shop.currency;
      const sum = shop.basket
        .filter((b) => b.day === today && b.currency === cur)
        .reduce((acc, b) => acc + BigInt(b.shelfMinor), 0n);
      todayTotal = money(sum, cur);
    }
    const where = shop?.placeName ?? shop?.storeName ?? null;
    const label = shop
      ? where && !where.toLowerCase().includes(shop.retailerName.toLowerCase())
        ? `${shop.retailerName} · ${where}`
        : (where ?? shop.retailerName)
      : null;
    return {
      shop,
      todayTotal,
      label,
      start: (s) =>
        setShop({ ...s, channel: 'in_store', startedAt: new Date().toISOString(), basket: [] }),
      end: () => {
        if (shop) {
          const next = [
            ...archive,
            ...shop.basket.map((b) => ({ marketCode: shop.marketCode, currency: b.currency, shelfMinor: b.shelfMinor, day: b.day })),
          ];
          setArchive(next);
          void AsyncStorage.setItem(ARCHIVE_KEY, JSON.stringify(next));
        }
        setShop(null);
      },
      spendBetween: (marketCode, from, to) => {
        const live = shop?.marketCode === marketCode
          ? shop.basket.map((b) => ({ marketCode, currency: b.currency, shelfMinor: b.shelfMinor, day: b.day }))
          : [];
        const all = [...archive, ...live].filter((a) => a.marketCode === marketCode && a.day >= from && a.day <= to);
        const cur = all[0]?.currency;
        if (!cur || !isCurrencyCode(cur)) return null;
        return money(all.filter((a) => a.currency === cur).reduce((acc, a) => acc + BigInt(a.shelfMinor), 0n), cur);
      },
      addToBasket: (item) =>
        setShop((prev) => {
          if (!prev) return prev;
          const basket = prev.basket.filter((b) => !(b.variantId === item.variantId && b.day === today));
          basket.push({ ...item, day: today, addedAt: new Date().toISOString() });
          return { ...prev, basket };
        }),
      removeFromBasket: (variantId) =>
        setShop((prev) =>
          prev
            ? { ...prev, basket: prev.basket.filter((b) => !(b.variantId === variantId && b.day === today)) }
            : prev,
        ),
      setObsLocalId: (variantId, localId) =>
        setShop((prev) =>
          prev
            ? {
                ...prev,
                basket: prev.basket.map((b) =>
                  b.variantId === variantId && b.day === today ? { ...b, obsLocalId: localId } : b,
                ),
              }
            : prev,
        ),
    };
  }, [shop, archive]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useShopSession(): ShopSessionState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useShopSession must be used within a ShopSessionProvider');
  return ctx;
}
