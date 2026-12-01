-- pgTAP tests for crowd barcode linking (D-043, M20). Run with `supabase test db`.
--
-- One proposal doesn't resolve a barcode; two distinct agreeing proposers do;
-- disagreement doesn't; a user can't vote twice; proposals are append-only.

begin;
select plan(10);

-- --- fixtures -------------------------------------------------------------
insert into auth.users (id) values
  ('f1000000-0000-0000-0000-000000000001'),
  ('f1000000-0000-0000-0000-000000000002'),
  ('f1000000-0000-0000-0000-000000000003');

insert into public.product (id, brand, name) values
  ('a1000000-0000-0000-0000-000000000001', 'Snail White', 'Gold Cream'),
  ('a1000000-0000-0000-0000-000000000002', 'Mistine', 'Aqua Base Sunscreen');
insert into public.product_variant (id, product_id, market, canonical_name) values
  ('b1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'TH', 'Snail White Gold Cream (TH)'),
  ('b1000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000002', 'TH', 'Mistine Aqua Base (TH)');

-- Act as a given user (auth.uid() reads the JWT claims).
create or replace function pg_temp.as_user(p uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', p::text, true);
$$;

-- --- assertions -----------------------------------------------------------
select pg_temp.as_user('f1000000-0000-0000-0000-000000000001');
select is(public.propose_identifier_link('8850000000017', 'b1000000-0000-0000-0000-000000000001'),
          'proposed', 'first proposal is recorded, not linked');
select is((select count(*)::int from public.identifier where id_value = '8850000000017'),
          0, 'one proposer does not resolve the barcode');

select is(public.propose_identifier_link('8850000000017', 'b1000000-0000-0000-0000-000000000002'),
          'already_proposed', 'same user cannot propose twice for one barcode');

select pg_temp.as_user('f1000000-0000-0000-0000-000000000002');
select is(public.propose_identifier_link('8850000000017', 'b1000000-0000-0000-0000-000000000002'),
          'proposed', 'a disagreeing second proposer does not link');

select pg_temp.as_user('f1000000-0000-0000-0000-000000000003');
select is(public.propose_identifier_link(' 8850000000017 ', 'b1000000-0000-0000-0000-000000000001'),
          'linked', 'two distinct proposers agreeing links the barcode');
select is((select variant_id from public.identifier where id_value = '8850000000017'),
          'b1000000-0000-0000-0000-000000000001'::uuid, 'barcode resolves to the agreed variant');
select is((select determined_by from public.identifier where id_value = '8850000000017'),
          'human'::public.determined_by, 'identifier row is marked determined_by human');

select pg_temp.as_user('f1000000-0000-0000-0000-000000000002');
select is(public.propose_identifier_link('8850000000017', 'b1000000-0000-0000-0000-000000000001'),
          'already_known', 'a mapped barcode takes no more proposals');

select throws_ok(
  $$ select public.propose_identifier_link('not-a-barcode', 'b1000000-0000-0000-0000-000000000001') $$,
  '22023', null, 'non-numeric barcode is rejected');

reset role;
select throws_ok(
  $$ delete from public.identifier_link_proposal $$,
  'identifier_link_proposal is append-only: DELETE is not permitted',
  'proposals are append-only');

select * from finish();
rollback;
