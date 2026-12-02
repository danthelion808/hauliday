import { useEffect, useRef, useState } from 'react';
import { useCapture } from './capture';
import { useShopSession } from './shopSession';
import { captureObservation } from './observations';
import { removePending } from './queue';
import { useTrip } from './trip';
import { useHaul, type HaulStatus } from './haul';
import { money, isCurrencyCode, type Money } from '@hauliday/money';

/** Marker on the capture session: the user undid this scan's share. */
const UNDONE = 'undone';

export type ShareState = 'off' | 'sharing' | 'shared' | 'queued' | 'undone' | 'already' | 'failed';

/**
 * Share-by-default (D-042). Inside a live shop session, the verdict screen queues
 * the observation straight away through the normal captureObservation path —
 * offline-first, store resolved at sync — and offers undo. Undo only touches the
 * local queue; a synced row stays in the ledger (append-only, #1).
 */
export function useAutoShare(destCode: string | null, destCurrency: string | null) {
  const { session, markShared } = useCapture();
  const { shop, addToBasket, setObsLocalId } = useShopSession();
  const { active } = useTrip();
  const haul = useHaul();
  const live = !!shop && !!destCode && shop.marketCode === destCode;
  const [state, setState] = useState<ShareState>(live ? 'sharing' : 'off');
  /** The haul item this scan ticked, and what it was before (for undo). */
  const [tick, setTick] = useState<{ id: string; prev: HaulStatus; prevPaid: Money | null } | null>(null);
  const started = useRef(false);

  const variant = session?.variant ?? null;
  const shelf = session?.destShelfMinor ?? null;

  useEffect(() => {
    if (!live || !shop || !variant || shelf == null || !destCurrency) {
      setState('off');
      return;
    }
    if (started.current) return;
    started.current = true;
    addToBasket({
      variantId: variant.variantId,
      name: variant.productName,
      shelfMinor: shelf.toString(),
      currency: destCurrency,
      obsLocalId: session?.sharedLocalId && session.sharedLocalId !== UNDONE ? session.sharedLocalId : null,
    });
    if (session?.sharedLocalId === UNDONE) {
      setState('undone');
      return;
    }
    if (session?.sharedLocalId) {
      setState('shared');
      return;
    }
    // Auto-tick (D-048): a scan of something on the trip's haul list, inside a shop
    // session on that trip, ticks it. It's in the basket by default, so it's
    // bought at this shelf price; "not buying it" on the verdict drops it to found.
    const tripId = active?.phase === 'on' ? active.trip.id : null;
    const item = tripId ? haul.find(variant.variantId, tripId) : undefined;
    if (item && item.status !== 'bought' && isCurrencyCode(destCurrency)) {
      setTick({ id: item.id, prev: item.status, prevPaid: item.paid });
      haul.update(item.id, { status: 'bought', paid: money(shelf, destCurrency) });
    }
    setState('sharing');
    captureObservation({
      ...(item ? { haulItemId: item.id } : {}),
      variantId: variant.variantId,
      ...(shop.retailerId
        ? { retailerId: shop.retailerId }
        : { retailerName: shop.retailerName, retailerCountry: shop.marketCode }),
      channel: 'in_store',
      amountMinor: Number(shelf),
      currency: destCurrency,
      taxInclusive: true,
      locality: shop.cityId || undefined,
      ...(shop.placeId
        ? {
            placeId: shop.placeId,
            placeName: shop.placeName,
            placeAddress: shop.placeAddress,
            placeLat: shop.placeLat,
            placeLng: shop.placeLng,
          }
        : { storeName: shop.storeName, storeArea: shop.storeArea }),
    })
      .then((res) => {
        markShared(res.localId);
        setObsLocalId(variant.variantId, res.localId);
        setState(res.synced ? 'shared' : 'queued');
      })
      .catch(() => setState('failed'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, variant?.variantId, shelf]);

  async function undo() {
    const id = session?.sharedLocalId;
    if (!id || id === UNDONE) return;
    const r = await removePending(id);
    if (r === 'removed') {
      markShared(UNDONE); // remembered for this scan, so coming back doesn't re-share
      if (variant) setObsLocalId(variant.variantId, null);
      setState('undone');
    } else {
      setState('already');
    }
  }

  /** Undo the haul tick only (the share has its own undo). */
  function undoTick() {
    if (!tick) return;
    haul.update(tick.id, { status: tick.prev, paid: tick.prevPaid });
    setTick(null);
  }

  return { state, undo, live, tick, undoTick };
}
