import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

const KEY = 'hauliday.linkqueue.v1';

/** "This barcode is that catalogue item" (D-043), awaiting sync. */
export interface PendingLink {
  localId: string;
  gtin: string;
  variantId: string;
  createdAt: string;
}

export type LinkResult = 'linked' | 'proposed' | 'already_proposed' | 'already_known' | 'queued';

async function read(): Promise<PendingLink[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as PendingLink[]) : [];
  } catch {
    return [];
  }
}

const KNOWN: ReadonlySet<string> = new Set(['linked', 'proposed', 'already_proposed', 'already_known']);

/*
 * Known gap (D-043, agreed 2026-12-02): agreement is a raw count of two distinct
 * proposer ids, and anon users are real auth users, so one person with two anon
 * sessions can confirm their own link. Accepted for Iteration 1. Follow-up:
 * weight agreement by observer_trust inside propose_identifier_link (e.g. the
 * sum of proposer trust scores must clear a threshold) rather than counting heads.
 */

/**
 * Send queued link proposals. Like observations, a proposal made in a basement
 * waits on the phone until there's signal (#6). The server decides whether it
 * resolves the barcode (two agreeing shoppers); we only report what it said.
 */
export async function flushLinks(): Promise<Map<string, LinkResult>> {
  const items = await read();
  const results = new Map<string, LinkResult>();
  if (items.length === 0) return results;
  const done = new Set<string>();
  for (const it of items) {
    const { data, error } = await supabase.rpc('propose_identifier_link', {
      p_gtin: it.gtin,
      p_variant_id: it.variantId,
    });
    if (error) {
      // 22023 = not a barcode: it will never succeed, so drop it.
      if (error.code === '22023') done.add(it.localId);
      continue;
    }
    if (typeof data === 'string' && KNOWN.has(data)) {
      results.set(it.localId, data as LinkResult);
      done.add(it.localId);
    }
  }
  // Re-read so a proposal queued mid-flush isn't lost.
  const current = await read();
  await AsyncStorage.setItem(KEY, JSON.stringify(current.filter((i) => !done.has(i.localId))));
  return results;
}

/** Queue a link proposal and try to send it now. */
export async function proposeLink(gtin: string, variantId: string): Promise<LinkResult> {
  const item: PendingLink = {
    localId: `${Date.now()}-${Math.round(Math.random() * 1e9)}`,
    gtin,
    variantId,
    createdAt: new Date().toISOString(),
  };
  const items = await read();
  items.push(item);
  await AsyncStorage.setItem(KEY, JSON.stringify(items));
  const results = await flushLinks().catch(() => new Map<string, LinkResult>());
  return results.get(item.localId) ?? 'queued';
}
