import { money, type Money, type CurrencyCode, isCurrencyCode } from '@hauliday/money';

/**
 * Pure trip logic (Iteration 2, D-047/D-049): which trip is active, how long
 * you're away for customs purposes, and how far a basket is towards a tax-free
 * minimum. Dates are ISO YYYY-MM-DD local dates; no clocks or timezones in here.
 */

export interface TripDates {
  id: string;
  startsOn: string; // YYYY-MM-DD
  endsOn: string; // YYYY-MM-DD
}

export type TripPhase = 'on' | 'upcoming';

const DAY = 86_400_000;
const dayNumber = (iso: string): number => Math.round(Date.parse(iso + 'T00:00:00Z') / DAY);

/** Whole days from a to b (b − a). */
export function daysBetween(a: string, b: string): number {
  return dayNumber(b) - dayNumber(a);
}

/**
 * The active trip: the one whose dates include today; otherwise the next one
 * to start. Ended trips never count. Ties go to the earliest start.
 */
export function activeTrip<T extends TripDates>(
  trips: readonly T[],
  today: string,
): { trip: T; phase: TripPhase; daysUntil: number } | null {
  const sorted = [...trips].sort((x, y) => dayNumber(x.startsOn) - dayNumber(y.startsOn));
  const on = sorted.find((t) => t.startsOn <= today && today <= t.endsOn);
  if (on) return { trip: on, phase: 'on', daysUntil: 0 };
  const next = sorted.find((t) => t.startsOn > today);
  return next ? { trip: next, phase: 'upcoming', daysUntil: daysBetween(today, next.startsOn) } : null;
}

/**
 * Days away for Singapore customs: counted from the departure day up to the day
 * before return, i.e. endsOn − startsOn (customs.gov.sg, checked 2026-12-02).
 */
export function daysAway(trip: Pick<TripDates, 'startsOn' | 'endsOn'>): number {
  return Math.max(0, daysBetween(trip.startsOn, trip.endsOn));
}

/** The subset of a market_rules row the meters need. Amounts in minor units. */
export interface MarketRules {
  market: string;
  vatRate: number | null;
  taxfreeMinPerShopDay: bigint | null;
  taxfreeMinPerTrip: bigint | null;
  taxfreeMinCurrency: string | null;
  taxfreeMinTaxInclusive: boolean | null;
  refundModel: 'instant' | 'departure_refund' | null;
  homeReliefLong: bigint | null;
  homeReliefShort: bigint | null;
  homeReliefLongMinDays: number | null;
  homeReliefCurrency: string | null;
  verified: boolean;
}

/** Home GST/duty relief for this trip's length, or null if the home market has none modelled. */
export function homeRelief(
  home: MarketRules,
  trip: Pick<TripDates, 'startsOn' | 'endsOn'>,
): { allowance: Money; long: boolean } | null {
  const cur = home.homeReliefCurrency;
  if (!cur || !isCurrencyCode(cur) || home.homeReliefLong == null || home.homeReliefShort == null) return null;
  const long = daysAway(trip) >= (home.homeReliefLongMinDays ?? 2);
  return { allowance: money(long ? home.homeReliefLong : home.homeReliefShort, cur), long };
}

/** Strip VAT from a VAT-inclusive amount, half-up, exactly (no float). */
export function exVat(m: Money, vatRate: number): Money {
  const bp = BigInt(Math.round(vatRate * 10_000));
  const den = 10_000n + bp;
  const num = m.amountMinor * 10_000n;
  const q = num / den;
  const rounded = (num % den) * 2n >= den ? q + 1n : q;
  return money(rounded, m.currency);
}

export interface TaxFreeProgress {
  /** What counts towards the minimum (VAT stripped when the minimum is ex-VAT). */
  counted: Money;
  minimum: Money;
  reached: boolean;
  /** 0..1, for the meter. */
  fraction: number;
  verified: boolean;
}

/**
 * How far a shop basket (shelf prices, VAT-inclusive as shown on the tag) is
 * towards the per-shop-per-day tax-free minimum. Null when the market has no
 * minimum modelled or the currencies don't line up.
 */
export function taxFreeProgress(basketShelf: Money, rules: MarketRules, scope: 'shop' | 'trip' = 'shop'): TaxFreeProgress | null {
  const min = scope === 'shop' ? rules.taxfreeMinPerShopDay : rules.taxfreeMinPerTrip;
  const cur = rules.taxfreeMinCurrency;
  if (min == null || !cur || !isCurrencyCode(cur) || basketShelf.currency !== cur) return null;
  const counted =
    rules.taxfreeMinTaxInclusive === false && rules.vatRate ? exVat(basketShelf, rules.vatRate) : basketShelf;
  const minimum = money(min, cur as CurrencyCode);
  const fraction = min === 0n ? 1 : Math.min(1, Number(counted.amountMinor) / Number(min));
  return { counted, minimum, reached: counted.amountMinor >= min, fraction, verified: rules.verified };
}
