import { enqueue, flush, pending, type PendingObservation } from './queue';

/** Local calendar date (what day it was on the shelf), not UTC. */
export function localDateISO(d: Date = new Date()): string {
  const offsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 10);
}

export interface ObservationInput {
  variantId: string;
  retailerId?: string; // picked from the list…
  retailerName?: string; // …or typed free-text (resolved/created at sync time)
  retailerCountry?: string; // market the chain was seen in (for create/dedup)
  channel: 'in_store' | 'online';
  amountMinor: number;
  currency: string;
  taxInclusive: boolean;
  locality?: string; // city slug where the price was seen (D-036)
  storeName?: string;
  storeArea?: string;
  placeId?: string;
  placeName?: string;
  placeAddress?: string;
  placeLat?: number;
  placeLng?: number;
  haulItemId?: string;
}

/**
 * Capture a price observation: always queue it locally first (offline-first),
 * then attempt to sync. The user's contribution is never lost to a dead signal.
 */
export async function captureObservation(
  input: ObservationInput,
): Promise<{ localId: string; synced: boolean; remaining: number }> {
  const item: PendingObservation = {
    localId: `${Date.now()}-${Math.round(Math.random() * 1e9)}`,
    createdAt: new Date().toISOString(),
    observedOn: localDateISO(),
    ...input,
  };
  await enqueue(item);
  const res = await flush();
  const stillQueued = (await pending()).some((p) => p.localId === item.localId);
  return { localId: item.localId, synced: !stillQueued, remaining: res.remaining };
}
