-- pgTAP for best_buys (M22): dest in-store vs home, channel labelled, only-here when no home price.
begin;
select plan(5);
insert into public.product (id, brand, name) values
  ('a4000000-0000-0000-0000-000000000001','Snail White','Gold Cream'),
  ('a4000000-0000-0000-0000-000000000002','Ele','Moist Gel');
insert into public.product_variant (id, product_id, market, canonical_name) values
  ('b4000000-0000-0000-0000-000000000001','a4000000-0000-0000-0000-000000000001','TH','SW'),
  ('b4000000-0000-0000-0000-000000000002','a4000000-0000-0000-0000-000000000002','TH','Ele');
insert into public.retailer (id, name, country, default_channel) values
  ('c4000000-0000-0000-0000-000000000001','Boots','TH','in_store'),
  ('c4000000-0000-0000-0000-000000000002','Shopee SG','SG','online');
insert into public.observation (variant_id, retailer_id, channel, amount_minor, currency, tax_inclusive, source, observed_on) values
  ('b4000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000001','in_store',29900,'THB',true,'seed',current_date),
  ('b4000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000002','online',2650,'SGD',true,'seed',current_date),
  ('b4000000-0000-0000-0000-000000000002','c4000000-0000-0000-0000-000000000001','in_store',25900,'THB',true,'seed',current_date);

select is((select count(*)::int from public.best_buys('TH','SG') where variant_id in ('b4000000-0000-0000-0000-000000000001','b4000000-0000-0000-0000-000000000002')), 2, 'both TH-priced variants listed');
select is((select dest_amount_minor from public.best_buys('TH','SG') where variant_id = 'b4000000-0000-0000-0000-000000000001'), 29900::bigint, 'dest in-store estimate');
select is((select home_channel from public.best_buys('TH','SG') where variant_id = 'b4000000-0000-0000-0000-000000000001'), 'online'::public.channel, 'home falls back to online, labelled');
select ok((select home_amount_minor is null from public.best_buys('TH','SG') where variant_id = 'b4000000-0000-0000-0000-000000000002'), 'no home price = only here');
select is((select count(*)::int from public.best_buys('KR','SG') where variant_id::text like 'b4000000%'), 0, 'nothing for a market with no prices');
select * from finish();
rollback;
