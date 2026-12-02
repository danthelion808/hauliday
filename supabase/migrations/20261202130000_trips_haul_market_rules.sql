-- M21 · Trips, the haul list, and market rules (Iteration 2, D-047…D-050).
--
-- A trip (city + dates) replaces the travelling/home toggle; the haul list hangs
-- off it and replaces the watchlist as the thing the app writes (the watchlist
-- table stays, frozen, and is backfilled here as "Someday" items). market_rules
-- holds the tax-free and home-allowance thresholds the meters read — each row says
-- whether it's been verified and where it came from, because these change.
--
-- None of this touches the observation ledger: trips and haul items are a user's
-- plan, mutable by design; prices stay append-only observations (#1).

-- ---------------------------------------------------------------------------
-- trip — owner-only. Active trip = today within [starts_on, ends_on], else the
-- next upcoming one (computed client-side on the user's local date).
-- ---------------------------------------------------------------------------
create table public.trip (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dest_market char(2) not null check (dest_market = upper(dest_market)),
  city        text not null,                     -- locality slug, e.g. 'bangkok' (D-036)
  starts_on   date not null,
  ends_on     date not null,
  home_market char(2) not null default 'SG' check (home_market = upper(home_market)),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint trip_dates_ordered check (ends_on >= starts_on)
);
create index trip_user_dates_idx on public.trip (user_id, starts_on);
create trigger set_updated_at before update on public.trip
  for each row execute function extensions.moddatetime (updated_at);

alter table public.trip enable row level security;
create policy "trip select own" on public.trip for select to authenticated
  using (user_id = (select auth.uid()));
create policy "trip insert own" on public.trip for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "trip update own" on public.trip for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "trip delete own" on public.trip for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- haul_item — what you mean to buy, on a trip or Someday (trip_id null).
-- Status: to_find → found (seen on a shelf; links the observation) → bought, or
-- skipped. Mutable on purpose: it's a plan, not a record of prices.
-- ---------------------------------------------------------------------------
create table public.haul_item (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null default auth.uid() references auth.users (id) on delete cascade,
  trip_id              uuid references public.trip (id) on delete set null,  -- deleting a trip → Someday
  product_variant_id   uuid not null references public.product_variant (id) on delete cascade,
  status               text not null default 'to_find'
                         check (status in ('to_find', 'found', 'bought', 'skipped')),
  target_amount_minor  bigint check (target_amount_minor is null or target_amount_minor >= 0),
  target_currency      char(3) check (target_currency is null or (char_length(target_currency) = 3 and target_currency = upper(target_currency))),
  want_in              char(2) check (want_in is null or want_in = upper(want_in)),  -- Someday hint: which destination (was watchlist.dest_country)
  note                 text,
  found_observation_id uuid references public.observation (id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint haul_item_target_pair check ((target_amount_minor is null) = (target_currency is null)),
  -- One row per product per trip (and one Someday row per product).
  constraint haul_item_one_per_trip unique nulls not distinct (user_id, trip_id, product_variant_id)
);
create index haul_item_user_trip_idx on public.haul_item (user_id, trip_id);
create trigger set_updated_at before update on public.haul_item
  for each row execute function extensions.moddatetime (updated_at);

alter table public.haul_item enable row level security;
create policy "haul_item select own" on public.haul_item for select to authenticated
  using (user_id = (select auth.uid()));
create policy "haul_item insert own" on public.haul_item for insert to authenticated
  with check (user_id = (select auth.uid())
              and (trip_id is null or exists (select 1 from public.trip t
                                              where t.id = trip_id and t.user_id = (select auth.uid()))));
create policy "haul_item update own" on public.haul_item for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
              and (trip_id is null or exists (select 1 from public.trip t
                                              where t.id = trip_id and t.user_id = (select auth.uid()))));
create policy "haul_item delete own" on public.haul_item for delete to authenticated
  using (user_id = (select auth.uid()));

-- Backfill: every watchlist row becomes a Someday haul item, keeping its
-- good-price target, note and destination hint. The watchlist table stays.
insert into public.haul_item
  (user_id, trip_id, product_variant_id, status, target_amount_minor, target_currency, want_in, note, created_at)
select w.user_id, null, w.variant_id, 'to_find', w.target_amount_minor, w.target_currency,
       w.dest_country, w.note, w.created_at
from public.watchlist w
on conflict on constraint haul_item_one_per_trip do nothing;

-- ---------------------------------------------------------------------------
-- market_rules — public read, service-role write. One row per market; a row can
-- carry destination rules (tax-free), home rules (allowance), or both. Every row
-- says whether a human has verified it against source_url, and when.
-- Money in minor units of the row's currency columns.
-- ---------------------------------------------------------------------------
create table public.market_rules (
  market                       char(2) primary key check (market = upper(market)),
  vat_rate                     numeric check (vat_rate is null or (vat_rate >= 0 and vat_rate < 1)),
  taxfree_min_per_shop_day     bigint,
  taxfree_min_per_trip         bigint,
  taxfree_min_currency         char(3),
  taxfree_min_tax_inclusive    boolean,      -- is the minimum measured with VAT in (TH) or out (JP)?
  refund_model                 text check (refund_model is null or refund_model in ('instant', 'departure_refund')),
  home_relief_long             bigint,       -- allowance when away >= home_relief_long_min_days
  home_relief_short            bigint,
  home_relief_long_min_days    integer,
  home_relief_currency         char(3),
  verified                     boolean not null default false,
  source_url                   text,
  checked_on                   date,
  notes                        text,
  updated_at                   timestamptz not null default now()
);
create trigger set_updated_at before update on public.market_rules
  for each row execute function extensions.moddatetime (updated_at);

alter table public.market_rules enable row level security;
create policy "market_rules readable by all" on public.market_rules
  for select to anon, authenticated using (true);

insert into public.market_rules
  (market, vat_rate, taxfree_min_per_shop_day, taxfree_min_per_trip, taxfree_min_currency,
   taxfree_min_tax_inclusive, refund_model, home_relief_long, home_relief_short,
   home_relief_long_min_days, home_relief_currency, verified, source_url, checked_on, notes)
values
  -- Thailand: ฿2,000 per store per day incl. VAT is from a 2020 TAT page; the
  -- ฿5,000 trip minimum and the 7% rate are unverified.
  ('TH', 0.07, 200000, 500000, 'THB', true, 'departure_refund', null, null, null, null,
   false, null, null,
   'Per-store minimum from a 2020 TAT page; trip minimum and VAT rate unverified.'),
  -- Japan: from 1 Nov 2026 you pay full price and are refunded after customs
  -- confirms export at departure. ¥5,000 per shop per day excluding tax; no
  -- consumables cap. Refund rate/fees not stated officially.
  ('JP', 0.10, 5000, null, 'JPY', false, 'departure_refund', null, null, null, null,
   false, 'https://www.mlit.go.jp/kankocho/tax-free/page01_000001_00028.html', '2026-12-02',
   'Refund-at-departure model from 2026-11-01. Rate and handling fees not stated officially.'),
  -- Singapore (home): GST relief S$500 if away 2+ days, S$100 under 2 days, days
  -- counted from departure day to the day before return. Liquor and tobacco excluded.
  ('SG', null, null, null, null, null, null, 50000, 10000, 2, 'SGD',
   true, 'https://www.customs.gov.sg/at-customs/arriving-in-singapore/duty-free-concession-gst-relief/', '2026-12-02',
   'Liquor and tobacco are excluded from GST relief.');
