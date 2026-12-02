# Iteration 2 plan — Trips

Status: **approved 2026-12-02** (Dani: "on to Phase 2"), in progress on `phase-2-trips`.
Decisions D-046…D-050. Not the roadmap's Phase 2 recognition (D-046).

Goal: the trip is the home screen. A trip has a city, dates and a haul list; it switches travelling
on and off by itself, ticks off what you find and buy, and shows the two thresholds haul shoppers
actually worry about: the tax-free minimum at this shop, and the allowance at home.

## Build order

1. **M21** — `trip`, `haul_item` (watchlist backfilled as Someday), `market_rules` (TH/JP/SG seeded
   with verified flags and sources). pgTAP.
2. **Active trip** replaces the travelling/home toggle; create/edit trip sheet (destination, city,
   dates); manual override in You.
3. **Five tabs** — trip / explore / scan (centre) / haul / you.
   - *Trip:* current/next trip card, haul progress, allowance meter (bought items in home currency
     vs relief, long/short by trip length), best buys for the city. No trip → add-a-trip prompt.
   - *Haul:* to find / found / bought / skipped + Someday. Added from product/result (replaces the heart).
   - *Explore:* best buys in the city (biggest saving vs home) and only-here, confidence shown.
   - *You:* account, contributions, home market, travelling override.
4. **Auto-tick + meters** — shop-session scans tick haul items found/bought with undo; per-shop
   tax-free meter from `market_rules` (+ TH trip total; JP refund-at-departure wording).
5. ss-2 throughout, light and dark. Tests, types from the local DB, web build.

## Out of scope

City pulse, receipts and recheck nudges (move 3), list import from screenshots, bring-back requests
(D-045), recognition (roadmap Phase 2).

## Done when

A shopper adds a Bangkok trip, sees it as "next trip · in N days" with their Someday items to pull
in; on the first day the app is in travelling mode without touching a toggle; scanning a haul item
in a shop session ticks it found, basketing ticks it bought, and the shop meter and the S$500 relief
meter move; Explore lists best buys and only-here items for Bangkok with confidence. pgTAP, unit
tests, typecheck and the web build pass.
