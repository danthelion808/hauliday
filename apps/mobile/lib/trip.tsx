import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { activeTrip, type MarketRules, type TripPhase } from '@hauliday/trip';
import {
  HOME_MARKETS,
  DESTINATION_CITIES,
  cityById,
  marketByCode,
  type Market,
  type DestinationCity,
} from './markets';
import { supabase } from './supabase';
import { localDateISO } from './observations';

// v3: the toggle became an override; trips decide by default (D-047).
const STORAGE_KEY = 'hauliday.trip.v3';
const LEGACY_KEY = 'hauliday.trip.v2';
const TRIPS_CACHE = 'hauliday.trips.v1';
const RULES_CACHE = 'hauliday.rules.v1';

export type TripMode = 'abroad' | 'home';
/** You-tab override. 'auto' = the active trip decides (D-047). */
export type ModeOverride = 'auto' | TripMode;

export interface Trip {
  id: string;
  destMarket: string;
  city: string; // DestinationCity.cityId
  startsOn: string; // YYYY-MM-DD
  endsOn: string;
  homeMarket: string;
}

export interface TripInput {
  id?: string;
  city: DestinationCity;
  startsOn: string;
  endsOn: string;
}

export interface ActiveTrip {
  trip: Trip;
  city: DestinationCity | null;
  phase: TripPhase;
  daysUntil: number;
}

interface TripState {
  home: Market;
  dest: DestinationCity | null;
  /** 'abroad' = haul comparison vs home; 'home' = local price check between stores. */
  mode: TripMode;
  /** Where you're shopping right now: dest when abroad, home when home. */
  shopping: Market | null;
  hydrated: boolean;
  trips: Trip[];
  active: ActiveTrip | null;
  override: ModeOverride;
  setOverride: (o: ModeOverride) => void;
  setHome: (m: Market) => void;
  setDest: (c: DestinationCity) => void;
  /** Kept for old call sites: setting a mode is a manual override. */
  setMode: (m: TripMode) => void;
  saveTrip: (t: TripInput) => Promise<Trip>;
  deleteTrip: (id: string) => Promise<void>;
  refreshTrips: () => Promise<void>;
  rulesFor: (market: string) => MarketRules | null;
}

const defaultHome = HOME_MARKETS[0]!;
const TripContext = createContext<TripState | null>(null);

interface TripRowDb {
  id: string;
  dest_market: string;
  city: string;
  starts_on: string;
  ends_on: string;
  home_market: string;
}
const fromRow = (r: TripRowDb): Trip => ({
  id: r.id,
  destMarket: r.dest_market,
  city: r.city,
  startsOn: r.starts_on,
  endsOn: r.ends_on,
  homeMarket: r.home_market,
});

interface RulesRowDb {
  market: string;
  vat_rate: number | null;
  taxfree_min_per_shop_day: number | null;
  taxfree_min_per_trip: number | null;
  taxfree_min_currency: string | null;
  taxfree_min_tax_inclusive: boolean | null;
  refund_model: string | null;
  home_relief_long: number | null;
  home_relief_short: number | null;
  home_relief_long_min_days: number | null;
  home_relief_currency: string | null;
  verified: boolean;
}
const big = (n: number | null): bigint | null => (n == null ? null : BigInt(n));
const fromRulesRow = (r: RulesRowDb): MarketRules => ({
  market: r.market,
  vatRate: r.vat_rate == null ? null : Number(r.vat_rate),
  taxfreeMinPerShopDay: big(r.taxfree_min_per_shop_day),
  taxfreeMinPerTrip: big(r.taxfree_min_per_trip),
  taxfreeMinCurrency: r.taxfree_min_currency,
  taxfreeMinTaxInclusive: r.taxfree_min_tax_inclusive,
  refundModel: r.refund_model === 'instant' || r.refund_model === 'departure_refund' ? r.refund_model : null,
  homeReliefLong: big(r.home_relief_long),
  homeReliefShort: big(r.home_relief_short),
  homeReliefLongMinDays: r.home_relief_long_min_days,
  homeReliefCurrency: r.home_relief_currency,
  verified: r.verified,
});

export function TripProvider({ children }: { children: ReactNode }) {
  const [home, setHomeState] = useState<Market>(defaultHome);
  const [manualDest, setManualDest] = useState<DestinationCity | null>(null);
  const [override, setOverrideState] = useState<ModeOverride>('auto');
  const [trips, setTrips] = useState<Trip[]>([]);
  const [rules, setRules] = useState<RulesRowDb[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [today, setToday] = useState(localDateISO());

  // Load persisted settings + cached trips/rules once (offline-first).
  useEffect(() => {
    (async () => {
      try {
        const raw = (await AsyncStorage.getItem(STORAGE_KEY)) ?? (await AsyncStorage.getItem(LEGACY_KEY));
        if (raw) {
          const saved = JSON.parse(raw) as { home?: string; destCity?: string; override?: ModeOverride };
          if (saved.home) setHomeState(marketByCode(saved.home) ?? defaultHome);
          if (saved.destCity) setManualDest(cityById(saved.destCity) ?? null);
          if (saved.override === 'abroad' || saved.override === 'home') setOverrideState(saved.override);
        }
        const cachedTrips = await AsyncStorage.getItem(TRIPS_CACHE);
        if (cachedTrips) setTrips(JSON.parse(cachedTrips) as Trip[]);
        const cachedRules = await AsyncStorage.getItem(RULES_CACHE);
        if (cachedRules) setRules(JSON.parse(cachedRules) as RulesRowDb[]);
      } catch {
        // first run or corrupt cache: defaults are fine
      } finally {
        setHydrated(true);
      }
    })();
  }, []);

  // The day rolls over while the app is open (a trip starts at midnight).
  useEffect(() => {
    const timer = setInterval(() => setToday(localDateISO()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ home: home.code, destCity: manualDest?.cityId ?? null, override }),
    );
  }, [home, manualDest, override, hydrated]);

  const refreshTrips = useCallback(async () => {
    const [{ data: tripRows, error }, { data: ruleRows }] = await Promise.all([
      supabase.from('trip').select('id, dest_market, city, starts_on, ends_on, home_market').order('starts_on'),
      supabase.from('market_rules').select('*'),
    ]);
    if (!error && tripRows) {
      const next = (tripRows as TripRowDb[]).map(fromRow);
      setTrips(next);
      void AsyncStorage.setItem(TRIPS_CACHE, JSON.stringify(next));
    }
    if (ruleRows) {
      setRules(ruleRows as unknown as RulesRowDb[]);
      void AsyncStorage.setItem(RULES_CACHE, JSON.stringify(ruleRows));
    }
  }, []);

  useEffect(() => {
    void refreshTrips();
    const { data } = supabase.auth.onAuthStateChange(() => void refreshTrips());
    return () => data.subscription.unsubscribe();
  }, [refreshTrips]);

  const saveTrip = useCallback(
    async (t: TripInput): Promise<Trip> => {
      const row = {
        dest_market: t.city.code,
        city: t.city.cityId,
        starts_on: t.startsOn,
        ends_on: t.endsOn,
        home_market: home.code,
      };
      const q = t.id
        ? supabase.from('trip').update(row).eq('id', t.id)
        : supabase.from('trip').insert(row);
      const { data, error } = await q.select('id, dest_market, city, starts_on, ends_on, home_market').single();
      if (error || !data) throw new Error(error?.message ?? 'Could not save the trip');
      await refreshTrips();
      return fromRow(data as TripRowDb);
    },
    [home.code, refreshTrips],
  );

  const deleteTrip = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('trip').delete().eq('id', id);
      if (error) throw new Error(error.message);
      await refreshTrips();
    },
    [refreshTrips],
  );

  const value = useMemo<TripState>(() => {
    const a = activeTrip(trips, today);
    const active: ActiveTrip | null = a
      ? { trip: a.trip, city: cityById(a.trip.city) ?? null, phase: a.phase, daysUntil: a.daysUntil }
      : null;
    // The trip's city wins as the destination (planning an upcoming trip still
    // points Explore at it); the manual pick is the fallback.
    const dest = active?.city ?? manualDest;
    const mode: TripMode =
      override !== 'auto' ? override : active?.phase === 'on' ? 'abroad' : 'home';
    return {
      home,
      dest,
      mode,
      shopping: mode === 'home' ? home : dest,
      hydrated,
      trips,
      active,
      override,
      setOverride: setOverrideState,
      setHome: setHomeState,
      setDest: setManualDest,
      setMode: (m) => setOverrideState(m),
      saveTrip,
      deleteTrip,
      refreshTrips,
      rulesFor: (market) => {
        const r = rules.find((x) => x.market === market.toUpperCase());
        return r ? fromRulesRow(r) : null;
      },
    };
  }, [home, manualDest, override, trips, rules, today, hydrated, saveTrip, deleteTrip, refreshTrips]);

  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

export function useTrip(): TripState {
  const ctx = useContext(TripContext);
  if (!ctx) throw new Error('useTrip must be used within a TripProvider');
  return ctx;
}

export { HOME_MARKETS, DESTINATION_CITIES, destinationsByCountry } from './markets';
