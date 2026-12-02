import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isCurrencyCode, money, type Money } from '@hauliday/money';
import { supabase } from './supabase';
import type { ResolvedVariant } from './catalog';
import { useTrip } from './trip';

/**
 * The haul list (D-048): what you mean to buy, on a trip or Someday. Local-first:
 * every change lands in AsyncStorage immediately and an op queue syncs it, so
 * ticking things off in a shop basement works (#6). Server is the source of
 * truth on refresh; pending ops are replayed on top.
 */

export type HaulStatus = 'to_find' | 'found' | 'bought' | 'skipped';

export interface HaulItem {
  id: string;
  tripId: string | null;
  variant: ResolvedVariant;
  status: HaulStatus;
  target: Money | null;
  wantIn: string | null;
  note: string | null;
  paid: Money | null;
  updatedAt: string;
}

type Op = { kind: 'upsert'; item: HaulItem } | { kind: 'delete'; id: string };

const ITEMS_KEY = 'hauliday.haul.v1';
const OPS_KEY = 'hauliday.haulops.v1';

function uuid(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const toMoney = (minor: number | null, cur: string | null): Money | null =>
  minor != null && cur && isCurrencyCode(cur) ? money(BigInt(minor), cur) : null;

interface HaulRowDb {
  id: string;
  trip_id: string | null;
  status: HaulStatus;
  target_amount_minor: number | null;
  target_currency: string | null;
  want_in: string | null;
  note: string | null;
  paid_amount_minor: number | null;
  paid_currency: string | null;
  updated_at: string;
  product_variant: {
    id: string;
    market: string;
    size_value: number | null;
    size_unit: string | null;
    canonical_name: string;
    product: { brand: string; name: string };
  };
}

const fromRow = (r: HaulRowDb): HaulItem => ({
  id: r.id,
  tripId: r.trip_id,
  status: r.status,
  target: toMoney(r.target_amount_minor, r.target_currency),
  wantIn: r.want_in,
  note: r.note,
  paid: toMoney(r.paid_amount_minor, r.paid_currency),
  updatedAt: r.updated_at,
  variant: {
    variantId: r.product_variant.id,
    brand: r.product_variant.product.brand,
    productName: r.product_variant.product.name,
    canonicalName: r.product_variant.canonical_name,
    market: r.product_variant.market,
    sizeValue: r.product_variant.size_value,
    sizeUnit: r.product_variant.size_unit,
  },
});

const toDb = (it: HaulItem) => ({
  id: it.id,
  trip_id: it.tripId,
  product_variant_id: it.variant.variantId,
  status: it.status,
  target_amount_minor: it.target ? Number(it.target.amountMinor) : null,
  target_currency: it.target?.currency ?? null,
  want_in: it.wantIn,
  note: it.note,
  paid_amount_minor: it.paid ? Number(it.paid.amountMinor) : null,
  paid_currency: it.paid?.currency ?? null,
});

// Money holds bigint, which JSON can't; store minor units as strings.
type Stored = Omit<HaulItem, 'target' | 'paid'> & {
  target: { minor: string; cur: string } | null;
  paid: { minor: string; cur: string } | null;
};
const store = (it: HaulItem): Stored => ({
  ...it,
  target: it.target ? { minor: it.target.amountMinor.toString(), cur: it.target.currency } : null,
  paid: it.paid ? { minor: it.paid.amountMinor.toString(), cur: it.paid.currency } : null,
});
const unstore = (s: Stored): HaulItem => ({
  ...s,
  target: s.target && isCurrencyCode(s.target.cur) ? money(BigInt(s.target.minor), s.target.cur) : null,
  paid: s.paid && isCurrencyCode(s.paid.cur) ? money(BigInt(s.paid.minor), s.paid.cur) : null,
});
type StoredOp = { kind: 'upsert'; item: Stored } | { kind: 'delete'; id: string };

async function readOps(): Promise<Op[]> {
  try {
    const raw = await AsyncStorage.getItem(OPS_KEY);
    const ops = raw ? (JSON.parse(raw) as StoredOp[]) : [];
    return ops.map((o) => (o.kind === 'upsert' ? { kind: 'upsert', item: unstore(o.item) } : o));
  } catch {
    return [];
  }
}
async function writeOps(ops: Op[]): Promise<void> {
  const stored: StoredOp[] = ops.map((o) => (o.kind === 'upsert' ? { kind: 'upsert', item: store(o.item) } : o));
  await AsyncStorage.setItem(OPS_KEY, JSON.stringify(stored));
}

/** Push queued haul changes. Failures stay queued; a duplicate (23505) is dropped. */
export async function flushHaul(): Promise<number> {
  const ops = await readOps();
  if (ops.length === 0) return 0;
  const left: Op[] = [];
  for (const op of ops) {
    const { error } =
      op.kind === 'upsert'
        ? await supabase.from('haul_item').upsert(toDb(op.item), { onConflict: 'id' })
        : await supabase.from('haul_item').delete().eq('id', op.id);
    if (error && error.code !== '23505') left.push(op);
  }
  // Keep anything queued while we were sending.
  const now = await readOps();
  await writeOps([...left, ...now.slice(ops.length)]);
  return left.length;
}

interface HaulState {
  items: HaulItem[];
  forTrip: (tripId: string | null) => HaulItem[];
  find: (variantId: string, tripId: string | null) => HaulItem | undefined;
  add: (variant: ResolvedVariant, tripId: string | null, extra?: Partial<Pick<HaulItem, 'target' | 'note' | 'wantIn'>>) => HaulItem;
  update: (id: string, patch: Partial<Omit<HaulItem, 'id' | 'variant'>>) => void;
  remove: (id: string) => void;
  refresh: () => Promise<void>;
}

const Ctx = createContext<HaulState | null>(null);

export function HaulProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<HaulItem[]>([]);
  const itemsRef = useRef<HaulItem[]>([]);
  itemsRef.current = items;

  const persist = (next: HaulItem[]) => {
    setItems(next);
    void AsyncStorage.setItem(ITEMS_KEY, JSON.stringify(next.map(store)));
  };

  const enqueue = async (op: Op) => {
    await writeOps([...(await readOps()), op]);
    void flushHaul().catch(() => {});
  };

  const refresh = useCallback(async () => {
    await flushHaul().catch(() => {});
    const { data, error } = await supabase
      .from('haul_item')
      .select(
        'id, trip_id, status, target_amount_minor, target_currency, want_in, note, paid_amount_minor, paid_currency, updated_at, product_variant!inner(id, market, size_value, size_unit, canonical_name, product!inner(brand, name))',
      )
      .order('created_at', { ascending: false });
    if (error || !data) return;
    let next = (data as unknown as HaulRowDb[]).map(fromRow);
    // Replay anything still queued so the screen shows the user's latest intent.
    for (const op of await readOps()) {
      next =
        op.kind === 'upsert'
          ? [op.item, ...next.filter((i) => i.id !== op.item.id)]
          : next.filter((i) => i.id !== op.id);
    }
    persist(next);
  }, []);

  useEffect(() => {
    void AsyncStorage.getItem(ITEMS_KEY)
      .then((raw) => {
        if (raw) setItems((JSON.parse(raw) as Stored[]).map(unstore));
      })
      .catch(() => {});
    void refresh();
    const { data } = supabase.auth.onAuthStateChange(() => void refresh());
    return () => data.subscription.unsubscribe();
  }, [refresh]);

  const value = useMemo<HaulState>(
    () => ({
      items,
      forTrip: (tripId) => items.filter((i) => i.tripId === tripId),
      find: (variantId, tripId) => items.find((i) => i.variant.variantId === variantId && i.tripId === tripId),
      add: (variant, tripId, extra) => {
        const existing = itemsRef.current.find((i) => i.variant.variantId === variant.variantId && i.tripId === tripId);
        if (existing) return existing;
        const item: HaulItem = {
          id: uuid(),
          tripId,
          variant,
          status: 'to_find',
          target: extra?.target ?? null,
          wantIn: extra?.wantIn ?? null,
          note: extra?.note ?? null,
          paid: null,
          updatedAt: new Date().toISOString(),
        };
        persist([item, ...itemsRef.current]);
        void enqueue({ kind: 'upsert', item });
        return item;
      },
      update: (id, patch) => {
        const cur = itemsRef.current.find((i) => i.id === id);
        if (!cur) return;
        const item = { ...cur, ...patch, updatedAt: new Date().toISOString() };
        persist(itemsRef.current.map((i) => (i.id === id ? item : i)));
        void enqueue({ kind: 'upsert', item });
      },
      remove: (id) => {
        persist(itemsRef.current.filter((i) => i.id !== id));
        void enqueue({ kind: 'delete', id });
      },
      refresh,
    }),
    [items, refresh],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useHaul(): HaulState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useHaul must be used within a HaulProvider');
  return ctx;
}

/**
 * The bookmark on product rows and the verdict (replaces the watchlist heart):
 * saved = on the active trip's haul, or Someday when there's no trip.
 */
export function useHaulToggle() {
  const haul = useHaul();
  const { active } = useTrip();
  const tripId = active?.trip.id ?? null;
  return {
    tripId,
    has: (variantId: string) => !!haul.find(variantId, tripId),
    toggle: (variant: ResolvedVariant) => {
      const it = haul.find(variant.variantId, tripId);
      if (it) haul.remove(it.id);
      else haul.add(variant, tripId);
    },
  };
}
