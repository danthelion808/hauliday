-- M20 · Crowd barcode linking (D-043). A narrow loosening of D-016: users still
-- can't create variants, but they can say "this unknown barcode is that catalogue
-- item". Each say-so is an append-only proposal (one per user per barcode); the
-- barcode resolves for everyone only once two distinct users agree on the same
-- gtin → variant, at which point we write the identifier row ourselves.
--
-- Why two: one mis-tap from one person shouldn't mislabel a barcode for everyone.
-- Known gap: anon users are real auth users (D-033), so one person with two anon
-- sessions could self-confirm. Trust-weighting is the follow-up, not this slice.

-- ---------------------------------------------------------------------------
-- identifier.determined_by — who decided this barcode maps to this variant.
-- Nullable: pre-M20 rows came from the seed/catalogue loaders and stay null.
-- ---------------------------------------------------------------------------
alter table public.identifier
  add column determined_by public.determined_by;

comment on column public.identifier.determined_by is
  'Who established the mapping (D-043): human = two agreeing user link proposals. Null on loader rows.';

-- ---------------------------------------------------------------------------
-- identifier_link_proposal — append-only, one per proposer per barcode.
-- ---------------------------------------------------------------------------
create table public.identifier_link_proposal (
  id          uuid primary key default gen_random_uuid(),
  gtin        text not null check (gtin ~ '^[0-9]{8,14}$'),
  variant_id  uuid not null references public.product_variant (id) on delete restrict,
  proposer_id uuid not null default auth.uid() references auth.users (id),
  created_at  timestamptz not null default now(),
  constraint identifier_link_proposal_one_per_proposer unique (proposer_id, gtin)
);

create index identifier_link_proposal_gtin_variant_idx
  on public.identifier_link_proposal (gtin, variant_id);

comment on table public.identifier_link_proposal is
  'D-043: a user''s claim that an unknown barcode is an existing variant. Append-only; two distinct proposers agreeing resolves it.';

-- Append-only, belt and braces (as M4): trigger blocks UPDATE/DELETE for every
-- role including service_role, and RLS grants no update/delete policy.
create or replace function public.reject_link_proposal_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'identifier_link_proposal is append-only: % is not permitted', tg_op
    using errcode = 'restrict_violation';
end;
$$;

create trigger identifier_link_proposal_no_update
  before update on public.identifier_link_proposal
  for each row execute function public.reject_link_proposal_mutation();
create trigger identifier_link_proposal_no_delete
  before delete on public.identifier_link_proposal
  for each row execute function public.reject_link_proposal_mutation();

alter table public.identifier_link_proposal enable row level security;

create policy "identifier_link_proposal insert own"
  on public.identifier_link_proposal for insert to authenticated
  with check (proposer_id = auth.uid());

create policy "identifier_link_proposal read own"
  on public.identifier_link_proposal for select to authenticated
  using (proposer_id = auth.uid());

-- ---------------------------------------------------------------------------
-- propose_identifier_link — the only way the app writes. Records the caller's
-- proposal and, if it makes two distinct agreeing proposers, writes the
-- identifier row (determined_by human) when the barcode isn't mapped yet.
--
-- Returns one of:
--   'linked'           this proposal tipped it — barcode now resolves
--   'proposed'         recorded; waiting for a second shopper to agree
--   'already_proposed' this user already proposed for this barcode (append-only,
--                      no changing your mind — the first answer stands)
--   'already_known'    the barcode already maps to a variant; nothing written
-- ---------------------------------------------------------------------------
create or replace function public.propose_identifier_link(
  p_gtin       text,
  p_variant_id uuid
) returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid   uuid := auth.uid();
  v_gtin  text := regexp_replace(coalesce(p_gtin, ''), '\s', '', 'g');
  v_type  public.identifier_type;
  v_agree int;
begin
  if v_uid is null then
    raise exception 'propose_identifier_link: not signed in' using errcode = '28000';
  end if;
  if v_gtin !~ '^[0-9]{8,14}$' then
    raise exception 'propose_identifier_link: % is not a barcode', p_gtin using errcode = '22023';
  end if;

  -- Serialise per barcode so two simultaneous agreeing proposals can't both
  -- miss each other (or both try to insert the identifier).
  perform pg_advisory_xact_lock(hashtext('identifier_link:' || v_gtin));

  if exists (select 1 from public.identifier where id_value = v_gtin) then
    return 'already_known';
  end if;

  insert into public.identifier_link_proposal (gtin, variant_id, proposer_id)
    values (v_gtin, p_variant_id, v_uid)
    on conflict on constraint identifier_link_proposal_one_per_proposer do nothing;
  if not found then
    return 'already_proposed';
  end if;

  select count(distinct proposer_id) into v_agree
    from public.identifier_link_proposal
   where gtin = v_gtin
     and variant_id = p_variant_id;

  if v_agree < 2 then
    return 'proposed';
  end if;

  v_type := case length(v_gtin)
              when 12 then 'upc'::public.identifier_type
              when 14 then 'gtin'::public.identifier_type
              else 'ean'::public.identifier_type
            end;

  insert into public.identifier (variant_id, id_type, id_value, determined_by)
    values (p_variant_id, v_type, v_gtin, 'human')
    on conflict on constraint identifier_unique_value do nothing;

  return 'linked';
end;
$$;

revoke all on function public.propose_identifier_link(text, uuid) from public;
grant execute on function public.propose_identifier_link(text, uuid) to authenticated;
