# Iteration 1 plan — the shop-floor loop

Status: **approved 2026-12-02** (Dani), in progress on `iteration-1-shop-floor`. Decisions D-040…D-045.

Goal: in a real Bangkok Boots, every scan either **answers** (an instant verdict from the crowd's
shelf price) or **collects** (one tap to confirm or correct it, shared by default). Comes before
Phase 2 recognition (D-040): the seed prices and the barcode-less Thai catalogue are crowd problems.

## Scope, in build order

0. **Decisions + plan.** D-040…D-045 in `decisions.md`; this doc; roadmap "Where we are".
1. **Design port to ss-2 (D-044).** `lib/theme.ts` becomes a token set mirroring Sessionist's
   `--ss-*` paper/stage values with ultramarine `#2B36CE` as hero; light/dark via `useColorScheme`.
   Fonts: Cal Sans + JetBrains Mono (expo-google-fonts), Satoshi self-hosted from Sessionist
   (ITF FFL — repo stays private). Proper tab icons, `hauliday.` wordmark with an ultramarine dot.
   Shared parts in `lib/ui.tsx`: pill Button, flat Card, pills for confidence/channel. Screens are
   restyled as they're touched; no logic rewrites in this step.
2. **Instant verdict on scan.** After a barcode resolves, also fetch the destination in-store
   estimate (`price_estimate(variant, dest country, 'in_store')`). A bottom sheet over the camera
   shows the product, a verdict hero computed from the crowd's dest price, a ledger line (*usually
   ฿299 · Boots Siam · 6 shoppers · 3 days · confidence*), and **Same price** / **It's different**.
   Same → shelf price = estimate → verdict. Different → the price screen. No dest estimate → the
   sheet shows the home estimates and goes straight to price entry. Home mode keeps its per-store
   comparison.
3. **Shop session + share by default (D-041, D-042).** A persisted shop session (retailer + store
   — Places place or free text — + channel in_store, started_at, running basket of scanned items
   with shelf prices). Compact "Shopping at X · change" card on the scan screen. Started from a
   picker ranking nearby stores (expo-location foreground, Places searchNearby), with autocomplete
   and manual entry as fallbacks. With a session, the verdict auto-queues the observation and shows
   "shared ✓ · undo"; without one, the old submit screen remains. Per-shop tax-free meter on the
   basket total vs a small per-country minimum-spend table in `lib/markets.ts` (TH ฿2,000/shop/day,
   JP ¥5,000; others null — unverified as of 2026-12).
4. **Verdict screen + hd-1 price ladder.** `result.tsx` becomes one hero card (saving is the hero
   number; sage/butter/stone/ultramarine by verdict state) plus the **hd-1 PriceLadder**: shelf price
   → after tax-free refund → on your card (home currency) → at home (channel + ledger line) → you
   save. Confidence, channel and FX-as-of stay visible.
5. **Barcode linking (D-043, M20).** Append-only `identifier_link_proposal` (gtin, variant_id,
   proposer_id, created_at; unique per proposer+gtin), RLS insert-own, and a SECURITY DEFINER
   `propose_identifier_link` that records the proposal and, once two distinct proposers agree on the
   same gtin → variant, inserts the `identifier` row (`determined_by` human — a new nullable column
   on `identifier`) if none exists. `product.tsx` unknown-barcode state: "We haven't matched this
   barcode yet", catalogue search, "this one" to propose; proposals queue offline like observations.

## Known gaps, accepted (2026-12-02)

- **Barcode-link agreement counts heads, not trust.** Two distinct proposer ids resolve a barcode, and
  anon users are real auth users, so one person with two anon sessions can confirm their own link.
  Accepted for now; follow-up is to weight agreement by `observer_trust` inside
  `propose_identifier_link` (sum of proposer trust must clear a threshold).
- **The tax-free basket counts everything scanned at the shop**, with a "not buying it" toggle on the
  verdict screen. It can overstate actual spend; good enough for a meter.
- **Tax-free thresholds** (TH ฿2,000, JP ¥5,000 per shop per day) are unverified as of 2026-12 and
  marked so in `lib/markets.ts`.

## Out of scope

Recognition (Phase 2), grounded catalogue fill (Phase 3), flagging/disputes for already-synced
contributions, per-city aggregation in `price_estimate`, bring-back requests (D-045, Iteration 4).

## Non-negotiables check

Observations stay append-only (undo only ever touches the *local* queue); channels never blend
(the sheet and ladder name the channel); confidence is on every price; no LLM on the read path;
capture and link proposals queue offline.

## Done when

A shopper in a Bangkok store, on 4G or offline: starts a shop session in two taps, scans a seeded
item and sees an instant verdict from the crowd price, confirms "same price" and sees "shared ✓",
scans an item that's different and corrects it in one screen, watches the tax-free meter fill, and
can link an unknown Thai barcode to a catalogue item (resolving for everyone after a second
shopper agrees). Package tests and the mobile typecheck pass; M20 is tested against a local DB
before it goes anywhere near cloud.
