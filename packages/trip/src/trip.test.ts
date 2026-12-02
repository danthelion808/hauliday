import { describe, it, expect } from 'vitest';
import { money } from '@hauliday/money';
import { activeTrip, daysAway, homeRelief, taxFreeProgress, exVat, type MarketRules } from './index.js';

const t = (id: string, startsOn: string, endsOn: string) => ({ id, startsOn, endsOn });

describe('activeTrip', () => {
  const trips = [t('bkk', '2027-01-12', '2027-01-16'), t('tyo', '2027-03-01', '2027-03-08'), t('old', '2026-10-01', '2026-10-05')];
  it('picks the trip whose dates include today', () => {
    expect(activeTrip(trips, '2027-01-12')).toMatchObject({ trip: { id: 'bkk' }, phase: 'on' });
    expect(activeTrip(trips, '2027-01-16')).toMatchObject({ trip: { id: 'bkk' }, phase: 'on' }); // last day counts
  });
  it('otherwise the next upcoming one, with days until', () => {
    expect(activeTrip(trips, '2027-01-09')).toEqual({ trip: trips[0], phase: 'upcoming', daysUntil: 3 });
    expect(activeTrip(trips, '2027-01-17')).toMatchObject({ trip: { id: 'tyo' }, phase: 'upcoming', daysUntil: 43 });
  });
  it('ended trips never count; none left means home mode', () => {
    expect(activeTrip(trips, '2027-04-01')).toBeNull();
    expect(activeTrip([], '2027-01-01')).toBeNull();
  });
});

const SG: MarketRules = {
  market: 'SG', vatRate: null, taxfreeMinPerShopDay: null, taxfreeMinPerTrip: null, taxfreeMinCurrency: null,
  taxfreeMinTaxInclusive: null, refundModel: null, homeReliefLong: 50000n, homeReliefShort: 10000n,
  homeReliefLongMinDays: 2, homeReliefCurrency: 'SGD', verified: true,
};

describe('SG home relief', () => {
  it('counts days from departure to the day before return', () => {
    expect(daysAway(t('x', '2027-01-12', '2027-01-16'))).toBe(4);
    expect(daysAway(t('x', '2027-01-12', '2027-01-13'))).toBe(1); // overnight = 1 day away
  });
  it('S$500 when away 2+ days, S$100 under 2', () => {
    expect(homeRelief(SG, t('x', '2027-01-12', '2027-01-14'))).toEqual({ allowance: money(50000n, 'SGD'), long: true });
    expect(homeRelief(SG, t('x', '2027-01-12', '2027-01-13'))).toEqual({ allowance: money(10000n, 'SGD'), long: false });
    expect(homeRelief(SG, t('x', '2027-01-12', '2027-01-12'))?.long).toBe(false); // day trip
  });
});

const TH: MarketRules = { ...SG, market: 'TH', vatRate: 0.07, taxfreeMinPerShopDay: 200000n, taxfreeMinPerTrip: 500000n,
  taxfreeMinCurrency: 'THB', taxfreeMinTaxInclusive: true, refundModel: 'departure_refund', homeReliefLong: null,
  homeReliefShort: null, homeReliefCurrency: null, verified: false };
const JP: MarketRules = { ...TH, market: 'JP', vatRate: 0.1, taxfreeMinPerShopDay: 5000n, taxfreeMinPerTrip: null,
  taxfreeMinCurrency: 'JPY', taxfreeMinTaxInclusive: false };

describe('tax-free progress', () => {
  it('TH counts the VAT-inclusive shelf total against ฿2,000', () => {
    const p = taxFreeProgress(money(148000n, 'THB'), TH)!;
    expect(p.counted).toEqual(money(148000n, 'THB'));
    expect(p.minimum).toEqual(money(200000n, 'THB'));
    expect(p.reached).toBe(false);
    expect(p.fraction).toBeCloseTo(0.74);
    expect(p.verified).toBe(false);
  });
  it('TH trip total uses the ฿5,000 trip minimum', () => {
    expect(taxFreeProgress(money(520000n, 'THB'), TH, 'trip')!.reached).toBe(true);
  });
  it('JP strips 10% tax before comparing with ¥5,000', () => {
    // ¥5,400 on the tags is ¥4,909 ex-tax: not there yet. ¥5,500 is exactly ¥5,000.
    expect(taxFreeProgress(money(5400n, 'JPY'), JP)!.reached).toBe(false);
    expect(taxFreeProgress(money(5500n, 'JPY'), JP)!.reached).toBe(true);
    expect(exVat(money(5400n, 'JPY'), 0.1)).toEqual(money(4909n, 'JPY'));
  });
  it('returns null on currency mismatch or no minimum', () => {
    expect(taxFreeProgress(money(100n, 'SGD'), TH)).toBeNull();
    expect(taxFreeProgress(money(100n, 'JPY'), JP, 'trip')).toBeNull();
  });
});
