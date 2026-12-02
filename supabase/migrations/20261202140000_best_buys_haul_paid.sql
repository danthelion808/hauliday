-- M22 · Explore + what you paid (Iteration 2, D-050).
--
-- best_buys(dest, home): for every variant with an in-store price in the
-- destination, the destination estimate beside the home estimate (in-store,
-- else online, labelled). Read-path SQL over our own ledger (#5); live
-- price_estimate rather than the MV because nothing refreshes the MV in prod
-- yet (D-050). Savings are computed in the app with the bundled card FX so
-- Explore and the verdict can't disagree.
--
-- haul_item.paid_*: the shelf price a bought item was ticked at, so the trip's
-- allowance meter can total what you're carrying home.

alter table public.haul_item
  add column paid_amount_minor bigint check (paid_amount_minor is null or paid_amount_minor >= 0),
  add column paid_currency char(3) check (paid_currency is null or (char_length(paid_currency) = 3 and paid_currency = upper(paid_currency))),
  add constraint haul_item_paid_pair check ((paid_amount_minor is null) = (paid_currency is null));

create or replace function public.best_buys(p_dest char(2), p_home char(2) default 'SG')
returns table (
  variant_id           uuid,
  brand                text,
  product_name         text,
  market               char(2),
  size_value           numeric,
  size_unit            text,
  gtin                 text,
  dest_amount_minor    bigint,
  dest_currency        char(3),
  dest_confidence      numeric,
  dest_count           integer,
  dest_freshest        date,
  dest_source          public.obs_source,
  home_amount_minor    bigint,
  home_currency        char(3),
  home_confidence      numeric,
  home_count           integer,
  home_channel         public.channel
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  with dest_variants as (
    select distinct o.variant_id
    from public.observation o
    join public.retailer r on r.id = o.retailer_id
    where r.country = upper(p_dest) and o.channel = 'in_store' and o.superseded_by is null
  )
  select
    pv.id, p.brand, p.name, pv.market, pv.size_value, pv.size_unit,
    (select i.id_value from public.identifier i where i.variant_id = pv.id order by i.created_at limit 1),
    d.amount_minor, d.currency, d.confidence, d.observation_count, d.freshest_observed_on, d.dominant_source,
    coalesce(hs.amount_minor, ho.amount_minor),
    coalesce(hs.currency, ho.currency),
    coalesce(hs.confidence, ho.confidence),
    coalesce(hs.observation_count, ho.observation_count),
    case when hs.amount_minor is not null then 'in_store'::public.channel
         when ho.amount_minor is not null then 'online'::public.channel end
  from dest_variants dv
  join public.product_variant pv on pv.id = dv.variant_id
  join public.product p on p.id = pv.product_id
  cross join lateral public.price_estimate(pv.id, upper(p_dest), 'in_store') d
  left join lateral (select * from public.price_estimate(pv.id, upper(p_home), 'in_store') x
                     where x.observation_count > 0) hs on true
  left join lateral (select * from public.price_estimate(pv.id, upper(p_home), 'online') x
                     where x.observation_count > 0) ho on true
  where d.observation_count > 0;
$$;
grant execute on function public.best_buys(char, char) to anon, authenticated;
