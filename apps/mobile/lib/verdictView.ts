import type { CurrencyCode, Money } from '@hauliday/money';
import { computeVerdict, type Verdict, type VerdictState } from '@hauliday/verdict';
import { crossRate } from './fxSnapshot';
import { taxFreeRate } from './markets';
import type { Estimate, HomeEstimates } from './catalog';
import type { PillTone } from './ui';

/** Colour means something (D-044): sage = saving, butter = caution, stone = neutral. */
export const VERDICT_TONE: Record<VerdictState, PillTone> = {
  great: 'sage',
  worth_it: 'butter',
  about_same: 'stone',
  cheaper_home: 'stone',
  only_here: 'hero',
};

export interface VerdictView {
  verdict: Verdict;
  /** The home estimate the verdict is computed against — carried whole for its ledger (#4). */
  homeEst: Estimate | null;
  /** In-store is like-for-like with a shelf price; online is a labelled fallback (#3). */
  homeChannel: 'in_store' | 'online' | null;
  taxFree: number;
  rate: string;
}

/**
 * Build the verdict for a dest shelf price against the home estimates. Null when
 * there's no card FX for the corridor — callers show the sticker price honestly
 * instead of a fabricated verdict.
 */
export function buildVerdict(
  destShelf: Money,
  destCode: string,
  homeCurrency: CurrencyCode,
  home: HomeEstimates | null,
): VerdictView | null {
  const homeEst = home?.inStore?.price ? home.inStore : home?.online?.price ? home.online : null;
  const homeChannel = homeEst ? (homeEst === home?.inStore ? 'in_store' : 'online') : null;
  const rate = crossRate(destShelf.currency, homeCurrency);
  if (!rate) return null;
  const taxFree = taxFreeRate(destCode);
  const verdict = computeVerdict({
    destShelf,
    taxFreeRate: taxFree,
    homeReference: homeEst?.price ?? null,
    fx: { base: destShelf.currency, quote: homeCurrency, rate },
  });
  return { verdict, homeEst, homeChannel, taxFree, rate };
}
