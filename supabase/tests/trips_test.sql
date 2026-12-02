-- pgTAP tests for trips, haul items and market rules (M21).
begin;
select plan(13);

insert into auth.users (id) values
  ('f2000000-0000-0000-0000-000000000001'),
  ('f2000000-0000-0000-0000-000000000002');
insert into public.product (id, brand, name) values ('a3000000-0000-0000-0000-000000000001', 'Mistine', 'Aqua Base');
insert into public.product_variant (id, product_id, market, canonical_name)
  values ('b3000000-0000-0000-0000-000000000001', 'a3000000-0000-0000-0000-000000000001', 'TH', 'Mistine Aqua Base (TH)');

create or replace function pg_temp.as_user(p uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', p::text, true),
         set_config('role', 'authenticated', true);
$$;

-- market rules seeded and public
select is((select count(*)::int from public.market_rules where market in ('TH','JP','SG')), 3, 'TH, JP, SG rules seeded');
select is((select refund_model from public.market_rules where market = 'JP'), 'departure_refund', 'JP refunds at departure');
select is((select home_relief_long from public.market_rules where market = 'SG'), 50000::bigint, 'SG long-trip relief is S$500');
select ok((select verified from public.market_rules where market = 'SG') and not (select verified from public.market_rules where market = 'TH'),
          'SG verified, TH not');

-- owner-only trips
select pg_temp.as_user('f2000000-0000-0000-0000-000000000001');
insert into public.trip (id, dest_market, city, starts_on, ends_on)
  values ('c3000000-0000-0000-0000-000000000001', 'TH', 'bangkok', current_date + 3, current_date + 7);
select is((select user_id from public.trip where id = 'c3000000-0000-0000-0000-000000000001'),
          'f2000000-0000-0000-0000-000000000001'::uuid, 'trip owner defaults to the caller');
select is((select home_market from public.trip where id = 'c3000000-0000-0000-0000-000000000001'), 'SG'::char(2), 'home defaults to SG');
select throws_ok($$ insert into public.trip (dest_market, city, starts_on, ends_on) values ('TH','bangkok', current_date, current_date - 1) $$,
                 '23514', null, 'ends_on before starts_on is rejected');

insert into public.haul_item (trip_id, product_variant_id) values
  ('c3000000-0000-0000-0000-000000000001', 'b3000000-0000-0000-0000-000000000001');
select is((select status from public.haul_item limit 1), 'to_find', 'new haul items start as to_find');
select throws_ok($$ insert into public.haul_item (trip_id, product_variant_id)
                    values ('c3000000-0000-0000-0000-000000000001', 'b3000000-0000-0000-0000-000000000001') $$,
                 '23505', null, 'one row per product per trip');
insert into public.haul_item (trip_id, product_variant_id) values (null, 'b3000000-0000-0000-0000-000000000001');
select throws_ok($$ insert into public.haul_item (trip_id, product_variant_id) values (null, 'b3000000-0000-0000-0000-000000000001') $$,
                 '23505', null, 'one Someday row per product');

select pg_temp.as_user('f2000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.trip), 0, 'other users cannot see my trips');
select is((select count(*)::int from public.haul_item), 0, 'other users cannot see my haul');
select throws_ok($$ insert into public.haul_item (trip_id, product_variant_id)
                    values ('c3000000-0000-0000-0000-000000000001', 'b3000000-0000-0000-0000-000000000001') $$,
                 '42501', null, 'cannot add to someone else''s trip');

select * from finish();
rollback;
