import { isCurrencyCode, money, type CurrencyCode, type Money } from '@hauliday/money';
import { computeVerdict, type Verdict } from '@hauliday/verdict';
import { supabase } from './supabase';
import { crossRate } from './fxSnapshot';
import { taxFreeRate } from './markets';
import type { ResolvedVariant } from './catalog';

export interface BestBuy {
  variant: ResolvedVariant;
  gtin: string | null;
  destPrice: Money;
  destConfidence: number;
  destCount: number;
  destFreshest: string | null;
  destSource: string | null;
  homePrice: Money | null;
  homeChannel: 'in_store' | 'online' | null;
  homeCount: number;
  homeConfidence: number;
  /** Null when there's no card FX for the corridor. */
  verdict: Verdict | null;
}

interface Row {
  variant_id: string;
  brand: string;
  product_name: string;
  market: string;
  size_value: number | null;
  size_unit: string | null;
  gtin: string | null;
  dest_amount_minor: number;
  dest_currency: string;
  dest_confidence: number;
  dest_count: number;
  dest_freshest: string | null;
  dest_source: string | null;
  home_amount_minor: number | null;
  home_currency: string | null;
  home_confidence: number | null;
  home_count: number | null;
  home_channel: 'in_store' | 'online' | null;
}

/**
 * Explore (D-050): every product with a crowd shelf price in the destination,
 * scored with the same verdict maths as the scan flow. Read-path SQL only (#5).
 * Split by the caller into best buys (saving, biggest first) and only-here.
 */
export async function getBestBuys(destCode: string, homeCode: string, homeCurrency: CurrencyCode): Promise<BestBuy[]> {
  const { data, error } = await supabase.rpc('best_buys', { p_dest: destCode, p_home: homeCode });
  if (error || !data) return [];
  return (data as unknown as Row[])
    .filter((r) => isCurrencyCode(r.dest_currency))
    .map((r) => {
      const destPrice = money(BigInt(r.dest_amount_minor), r.dest_currency as CurrencyCode);
      const homePrice =
        r.home_amount_minor != null && r.home_currency && isCurrencyCode(r.home_currency)
          ? money(BigInt(r.home_amount_minor), r.home_currency)
          : null;
      const rate = crossRate(destPrice.currency, homeCurrency);
      const verdict =
        rate && (!homePrice || homePrice.currency === homeCurrency)
          ? computeVerdict({
              destShelf: destPrice,
              taxFreeRate: taxFreeRate(destCode),
              homeReference: homePrice,
              fx: { base: destPrice.currency, quote: homeCurrency, rate },
            })
          : null;
      return {
        variant: {
          variantId: r.variant_id,
          brand: r.brand,
          productName: r.product_name,
          canonicalName: `${r.brand} ${r.product_name}`,
          market: r.market,
          sizeValue: r.size_value,
          sizeUnit: r.size_unit,
        },
        gtin: r.gtin,
        destPrice,
        destConfidence: Number(r.dest_confidence ?? 0),
        destCount: r.dest_count,
        destFreshest: r.dest_freshest,
        destSource: r.dest_source,
        homePrice,
        homeChannel: r.home_channel,
        homeCount: r.home_count ?? 0,
        homeConfidence: Number(r.home_confidence ?? 0),
        verdict,
      };
    });
}

/** Best buys: priced at home, cheaper here, biggest % first. */
export function rankBestBuys(all: BestBuy[]): BestBuy[] {
  return all
    .filter((b) => b.homePrice && b.verdict?.savingsPct != null && b.verdict.savingsPct > 0)
    .sort((a, b) => (b.verdict!.savingsPct ?? 0) - (a.verdict!.savingsPct ?? 0));
}

/** Only here: nobody has seen it on a shelf (or online) at home. */
export function onlyHere(all: BestBuy[]): BestBuy[] {
  return all.filter((b) => !b.homePrice).sort((a, b) => b.destCount - a.destCount);
}
