-- ============================================================================
-- Good Loop — SCRIPT 47: a company can be corrected, and can be sold the
--                        therapist side
--
-- Copy this whole file into the Supabase SQL editor and press Run.
-- Nothing to edit, nothing to uncomment. Safe to re-run.
--
-- ---------------------------------------------------------------------------
-- WHY — TWO THINGS THE COMMERCIAL CONSOLE COULD NOT DO
--
-- 1. "Once I register a company, I cannot erase it (let's say that I record
--     with a wrong name, but now the company code is already taken) and I
--     cannot modify it (let's say that I wrote the wrong HR email address)."
--
--    The screen had one action per row — Sospendi / Riattiva. A typo in the
--    name was permanent and the code it minted was burnt.
--
-- 2. "How can I create a company and activate also the Therapists side for
--     their workers? I cannot see an option to do that."
--
--    There was none, and the reason was deeper than a missing radio button:
--    the convention TYPE was not on the company row at all. It lived in the
--    built-in registry in `src/data/convention.ts` and in a build variable
--    (`VITE_COMPANY_CONVENTIONS`), so the only way to give a real customer
--    Professional Support was to edit an environment variable and redeploy.
--    Every company sold through the console resolved to plain Self Use, for
--    ever, whatever had been agreed in the contract.
--
--    It belongs on the row, where the team that sells the contract can set
--    it. That is the column below.
--
-- ---------------------------------------------------------------------------
-- WHAT A DELETE MAY AND MAY NOT DO
--
-- `profiles.company_id` is the code, with no foreign key behind it, so
-- deleting a company whose people have accounts does not fail — it leaves
-- every one of them carrying a code that resolves to nothing. They would
-- keep their account and silently lose the convention: no sponsor, no
-- professional support, no company challenges, and nothing on any screen to
-- say why.
--
-- So a company with ANYBODY on it cannot be deleted. The trigger below
-- refuses it, which means the rule holds when the console is bypassed and
-- not only when the button is greyed out. The answer for a live customer
-- that has to go is Sospendi: the contract stops, the row stays, and the
-- accounts keep pointing at something real.
--
-- Deleting is therefore for exactly the case reported: a row created five
-- minutes ago with the wrong name, that nobody has registered against.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. The convention type, on the row
-- ---------------------------------------------------------------------------
-- 'self-use'      — the audio library, alone. The default, because it is
--                   what every company sold so far actually resolves to and
--                   silently upgrading them would be a contract change made
--                   by a migration.
-- 'self-use-plus' — and sessions with a licensed professional by video:
--                   booking, the therapist's plan, the call. This is the
--                   switch that puts the Therapy tab in an employee's app.
alter table companies
  add column if not exists convention_type text not null default 'self-use';

alter table companies
  drop constraint if exists companies_convention_known;
alter table companies
  add constraint companies_convention_known
  check (convention_type in ('self-use', 'self-use-plus'));

update companies set convention_type = 'self-use' where convention_type is null;

-- ---------------------------------------------------------------------------
-- 2. An employee can learn their OWN company's convention
-- ---------------------------------------------------------------------------
-- The app has to know whether to offer the Therapy tab, and the person it is
-- deciding for is an ordinary employee: they have no policy on `companies`
-- (`companies_own_read` is HR only, deliberately — seats are commercial).
--
-- NOT added to `company_by_code`, which answers `anon` so that somebody
-- registering can check the code they were given. That one returns a name
-- and whether the contract is live, and nothing commercial; adding the seat
-- count or the plan to it would let anybody holding a code read a
-- customer's contract back out.
--
-- This one takes NO PARAMETER. The company is the caller's own, from their
-- own profile, so there is nothing to probe with.
create or replace function my_convention()
  returns table (name text, convention_type text, seats int, active boolean)
  language sql
  stable
  security definer
  set search_path = public
as $$
  select c.name, c.convention_type, c.seats, c.status = 'active'
    from companies c
   where my_company_id() is not null
     and c.id = my_company_id()
$$;

revoke all on function my_convention() from public;
grant execute on function my_convention() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. A company with people on it cannot be deleted
-- ---------------------------------------------------------------------------
-- See the header. The console greys the button out as well; this is the one
-- that cannot be bypassed.
create or replace function companies_refuse_delete_when_in_use() returns trigger
  language plpgsql
  security definer
  set search_path = public
as $$
declare
  n int;
begin
  select count(*) into n from profiles p where p.company_id = old.id;
  if n > 0 then
    raise exception 'this company still has % account(s) on it — suspend it instead of deleting it', n
      using errcode = 'P0001', hint = 'COMPANY_IN_USE';
  end if;
  -- The approved-address list is the company's own working document and goes
  -- with it; it names nobody who has an account (see the count above).
  delete from company_members m where m.company_id = old.id;
  return old;
end $$;

drop trigger if exists companies_refuse_delete_when_in_use on companies;
create trigger companies_refuse_delete_when_in_use
  before delete on companies
  for each row execute function companies_refuse_delete_when_in_use();

-- ---------------------------------------------------------------------------
-- Tell PostgREST the shape changed
-- ---------------------------------------------------------------------------
notify pgrst, 'reload schema';

-- Should print one row: the column, text, not null, default 'self-use'.
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'companies' and column_name = 'convention_type';

-- And which contract each company is on. Everything reads 'self-use' until
-- somebody sets it in the console — which is what they were already getting.
select id, name, convention_type, seats, status from companies order by name;
