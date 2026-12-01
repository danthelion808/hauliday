import { supabase } from './supabase';
import { isCurrencyCode, money, type Money, type CurrencyCode } from '@hauliday/money';

export interface ResolvedVariant {
  variantId: string;
  brand: string;
  productName: string;
  canonicalName: string;
  market: string;
  sizeValue: number | null;
  sizeUnit: string | null;
}

/** Barcode -> variant via the identifier fast path (a join, not ML — D-006). */
export async function resolveBarcode(gtin: string): Promise<ResolvedVariant | null> {
  const { data, error } = await supabase
    .from('identifier')
    .select(
      'variant_id, product_variant!inner(id, market, size_value, size_unit, canonical_name, product!inner(brand, name))',
    )
    .eq('id_value', gtin)
    .maybeSingle();

  if (error) {
    console.warn('[catalog] resolveBarcode:', error.message);
    return null;
  }
  if (!data) return null;

  const row = data as unknown as {
    product_variant: {
      id: string;
      market: string;
      size_value: number | null;
      size_unit: string | null;
      canonical_name: string;
      product: { brand: string; name: string };
    };
  };
  const v = row.product_variant;
  return {
    variantId: v.id,
    brand: v.product.brand,
    productName: v.product.name,
    canonicalName: v.canonical_name,
    market: v.market,
    sizeValue: v.size_value,
    sizeUnit: v.size_unit,
  };
}

export interface SearchResult {
  variant: ResolvedVariant;
  gtin: string | null;
  category: string | null;
  form: string | null;
  /** Home in-store estimate shown inline in results (null if none). */
  homePrice: Money | null;
  confidence: number;
  observationCount: number;
}

/**
 * Catalogue search via the search_catalogue RPC. Empty query browses; an optional
 * category filters to that category (for the category page).
 */
export async function searchVariants(
  query: string,
  country = 'SG',
  category?: string,
): Promise<SearchResult[]> {
  const { data, error } = await supabase.rpc('search_catalogue', {
    p_query: query,
    p_country: country,
    p_category: category ?? undefined,
  });
  if (error) {
    console.warn('[catalog] searchVariants:', error.message);
    return [];
  }
  const rows = (data ?? []) as unknown as Array<{
    variant_id: string;
    brand: string;
    product_name: string;
    canonical_name: string;
    category: string | null;
    form: string | null;
    market: string;
    size_value: number | null;
    size_unit: string | null;
    gtin: string | null;
    est_amount_minor: number | null;
    est_currency: string | null;
    est_count: number | null;
    est_confidence: number | null;
  }>;
  return rows.map((r) => ({
    variant: {
      variantId: r.variant_id,
      brand: r.brand,
      productName: r.product_name,
      canonicalName: r.canonical_name,
      market: r.market,
      sizeValue: r.size_value,
      sizeUnit: r.size_unit,
    },
    gtin: r.gtin,
    category: r.category,
    form: r.form,
    homePrice:
      r.est_amount_minor != null && r.est_currency != null && isCurrencyCode(r.est_currency)
        ? money(BigInt(r.est_amount_minor), r.est_currency)
        : null,
    confidence: Number(r.est_confidence ?? 0),
    observationCount: r.est_count ?? 0,
  }));
}

export interface CategoryTile {
  category: string;
  itemCount: number;
}

/** Categories with counts, for the catalogue landing. */
export async function listCategories(): Promise<CategoryTile[]> {
  const { data, error } = await supabase.rpc('catalogue_categories');
  if (error) {
    console.warn('[catalog] listCategories:', error.message);
    return [];
  }
  return ((data ?? []) as Array<{ category: string; item_count: number }>).map((r) => ({
    category: r.category,
    itemCount: r.item_count,
  }));
}

export type Channel = 'in_store' | 'online';

export interface Estimate {
  price: Money | null;
  confidence: number;
  observationCount: number;
  freshestObservedOn: string | null;
  dominantSource: string | null;
}

/**
 * Confidence-scored home estimate for one channel. Reads our own ledger via the
 * price_estimate function — no LLM on the read path (non-negotiable #5).
 */
export async function getEstimate(
  variantId: string,
  country: string,
  channel: Channel,
): Promise<Estimate | null> {
  const { data, error } = await supabase.rpc('price_estimate', {
    p_variant_id: variantId,
    p_country: country,
    p_channel: channel,
  });
  if (error) {
    console.warn('[catalog] getEstimate:', error.message);
    return null;
  }

  const r = data as unknown as {
    amount_minor: number | null;
    currency: string | null;
    confidence: number | null;
    observation_count: number | null;
    freshest_observed_on: string | null;
    dominant_source: string | null;
  } | null;
  if (!r) return null;

  const price =
    r.amount_minor != null && r.currency != null && isCurrencyCode(r.currency)
      ? money(BigInt(r.amount_minor), r.currency)
      : null;

  return {
    price,
    confidence: Number(r.confidence ?? 0),
    observationCount: r.observation_count ?? 0,
    freshestObservedOn: r.freshest_observed_on,
    dominantSource: r.dominant_source,
  };
}

export interface RetailerOption {
  id: string;
  name: string;
  defaultChannel: Channel;
}

/** Retailers in a country, for tagging where a price was seen. Public read. */
export async function listRetailers(country: string): Promise<RetailerOption[]> {
  const { data, error } = await supabase
    .from('retailer')
    .select('id, name, default_channel')
    .eq('country', country)
    .order('name');
  if (error) {
    console.warn('[catalog] listRetailers:', error.message);
    return [];
  }
  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    defaultChannel: r.default_channel as Channel,
  }));
}

// --- Watchlist ---------------------------------------------------------------

async function currentUid(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.id ?? null;
}

/** Variant ids the current user has saved. */
export async function getWatchlistIds(): Promise<Set<string>> {
  const { data, error } = await supabase.from('watchlist').select('variant_id');
  if (error) return new Set();
  return new Set((data ?? []).map((r) => r.variant_id as string));
}

export async function addWatch(variantId: string, destCountry?: string | null): Promise<void> {
  const uid = await currentUid();
  if (!uid) return;
  await supabase
    .from('watchlist')
    .insert({ user_id: uid, variant_id: variantId, dest_country: destCountry ?? null });
}

/** Set/clear which destination a saved item is for. */
export async function setWatchlistCountry(variantId: string, country: string | null): Promise<void> {
  const uid = await currentUid();
  if (!uid) return;
  await supabase
    .from('watchlist')
    .update({ dest_country: country })
    .eq('user_id', uid)
    .eq('variant_id', variantId);
}

export async function removeWatch(variantId: string): Promise<void> {
  const uid = await currentUid();
  if (!uid) return;
  await supabase.from('watchlist').delete().eq('user_id', uid).eq('variant_id', variantId);
}

export interface WatchItem {
  variant: ResolvedVariant;
  gtin: string | null;
  homePrice: Money | null;
  confidence: number;
  observationCount: number;
  target: Money | null;
  note: string | null;
  destCountry: string | null;
}

/** The user's saved variants with home estimate + target inline, newest first. */
export async function getWatchlist(country = 'SG'): Promise<WatchItem[]> {
  const { data, error } = await supabase.rpc('watchlist_items', { p_country: country });
  if (error || !data) return [];
  const rows = data as unknown as Array<{
    variant_id: string;
    brand: string;
    product_name: string;
    canonical_name: string;
    market: string;
    size_value: number | null;
    size_unit: string | null;
    gtin: string | null;
    est_amount_minor: number | null;
    est_currency: string | null;
    est_confidence: number | null;
    est_count: number | null;
    target_amount_minor: number | null;
    target_currency: string | null;
    note: string | null;
    dest_country: string | null;
  }>;
  return rows.map((r) => ({
    variant: {
      variantId: r.variant_id,
      brand: r.brand,
      productName: r.product_name,
      canonicalName: r.canonical_name,
      market: r.market,
      sizeValue: r.size_value,
      sizeUnit: r.size_unit,
    },
    gtin: r.gtin,
    homePrice:
      r.est_amount_minor != null && r.est_currency != null && isCurrencyCode(r.est_currency)
        ? money(BigInt(r.est_amount_minor), r.est_currency)
        : null,
    confidence: Number(r.est_confidence ?? 0),
    observationCount: r.est_count ?? 0,
    target:
      r.target_amount_minor != null && r.target_currency != null && isCurrencyCode(r.target_currency)
        ? money(BigInt(r.target_amount_minor), r.target_currency)
        : null,
    note: r.note,
    destCountry: r.dest_country,
  }));
}

/** Set (or clear, with null) the user's target price + note for a watched variant. */
export async function setWatchlistTarget(
  variantId: string,
  target: Money | null,
  note: string | null,
): Promise<void> {
  const uid = await currentUid();
  if (!uid) return;
  await supabase
    .from('watchlist')
    .update({
      target_amount_minor: target ? Number(target.amountMinor) : null,
      target_currency: target ? target.currency : null,
      note: note && note.trim() ? note.trim() : null,
    })
    .eq('user_id', uid)
    .eq('variant_id', variantId);
}

export interface RetailerPrice {
  retailerId: string;
  retailerName: string;
  price: Money;
  observationCount: number;
  freshestObservedOn: string | null;
}

/** Per-retailer price breakdown for a variant in a country + channel, cheapest first. */
export async function getRetailerPrices(
  variantId: string,
  country: string,
  channel: Channel,
): Promise<RetailerPrice[]> {
  const { data, error } = await supabase.rpc('retailer_prices', {
    p_variant_id: variantId,
    p_country: country,
    p_channel: channel,
  });
  if (error || !data) return [];
  const rows = data as unknown as Array<{
    retailer_id: string;
    retailer_name: string;
    amount_minor: number;
    currency: string;
    observation_count: number;
    freshest_observed_on: string | null;
  }>;
  return rows
    .filter((r) => isCurrencyCode(r.currency))
    .map((r) => ({
      retailerId: r.retailer_id,
      retailerName: r.retailer_name,
      price: money(BigInt(r.amount_minor), r.currency as CurrencyCode),
      observationCount: r.observation_count,
      freshestObservedOn: r.freshest_observed_on,
    }));
}

export interface HomeEstimates {
  inStore: Estimate | null;
  online: Estimate | null;
  /** True if we have at least one home observation on either channel. */
  soldAtHome: boolean;
}

/** Both channels for the home market. Channels surface separately (D-005). */
export async function getHomeEstimates(
  variantId: string,
  country: string,
): Promise<HomeEstimates> {
  const [inStore, online] = await Promise.all([
    getEstimate(variantId, country, 'in_store'),
    getEstimate(variantId, country, 'online'),
  ]);
  const soldAtHome =
    (inStore?.observationCount ?? 0) > 0 || (online?.observationCount ?? 0) > 0;
  return { inStore, online, soldAtHome };
}

export interface DestEstimate {
  /** The crowd's in-store shelf price in the destination (one channel, never blended). */
  estimate: Estimate;
  /** The chain most of those shoppers saw it at, for the ledger line. */
  topRetailer: string | null;
}

/**
 * Destination in-store estimate for the instant verdict on scan. Same
 * price_estimate the home side uses, pointed at the destination country — our
 * own ledger, no LLM (#5). Null when nobody has logged it there yet.
 */
export async function getDestEstimate(
  variantId: string,
  destCountry: string,
): Promise<DestEstimate | null> {
  const [estimate, retailers] = await Promise.all([
    getEstimate(variantId, destCountry, 'in_store'),
    getRetailerPrices(variantId, destCountry, 'in_store'),
  ]);
  if (!estimate || !estimate.price || estimate.observationCount === 0) return null;
  const top = [...retailers].sort((a, b) => b.observationCount - a.observationCount)[0];
  return { estimate, topRetailer: top?.retailerName ?? null };
}
