-- ============================================================================
-- Good Loop — SCRIPT 45: every protocol is free or premium
--
-- Copy this whole file into the Supabase SQL editor and press Run.
-- Nothing to edit, nothing to uncomment. Safe to re-run.
--
-- ---------------------------------------------------------------------------
-- WHY
--
-- The catalogue is being filled daily and the commercial decision — what is
-- given away and what is sold — is being made protocol by protocol, as each
-- one goes in. Until now there was nowhere to write it down, so it lived in
-- somebody's spreadsheet, which means it was not in the product and could
-- not be read back by anything.
--
-- `console → Catalogo → Dettagli` now asks the question, with two answers,
-- and this is the column it writes to.
--
-- ---------------------------------------------------------------------------
-- WHAT IT DOES NOT DO
--
-- It does not lock anything. Nothing in this app charges anybody: there is
-- no checkout, no payment provider and no subscription state, and a flag
-- that quietly refused to play a session would be a promise the product
-- cannot keep. `access` is a LABEL on the row today. When there is a
-- checkout, this is the column it reads.
--
-- It is also not the same thing as the two columns beside it:
--
--   `offer`  — a promotion: a price, or free, with a start and an end.
--              A premium protocol can have a free promotion running on it;
--              that is a launch, not a contradiction.
--   `tier`   — clinical / non-clinical. An editorial content label.
--
-- ---------------------------------------------------------------------------
-- WHAT HAPPENS TO THE PROTOCOLS THAT ALREADY EXIST
--
-- They become FREE, which is what they are today: everyone with an account
-- can already play every one of them. Defaulting them to premium would be a
-- price change performed by a migration, on material the POs have already
-- published, without anybody deciding it protocol by protocol. Whoever wants
-- a row to be premium says so on the Details board.
-- ============================================================================

alter table protocols
  add column if not exists access text not null default 'free';

-- Two answers and only two, so a typo in a script cannot invent a third
-- state that the console has no radio button for and the app cannot read.
alter table protocols
  drop constraint if exists protocols_access_known;
alter table protocols
  add constraint protocols_access_known
  check (access in ('free', 'premium'));

-- Rows written before the column existed carry NULL if the default was
-- somehow skipped (a restore from a dump, a column added by hand). Free, for
-- the reason in the header.
update protocols set access = 'free' where access is null;

-- ---------------------------------------------------------------------------
-- Tell PostgREST the shape changed
-- ---------------------------------------------------------------------------
-- Without this the API keeps serving the old column list and the console
-- reports a missing column that plainly exists.
notify pgrst, 'reload schema';

-- Should print one row: the column, text, not null.
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'protocols' and column_name = 'access';

-- And how the catalogue is divided right now (everything free, after this).
select access, count(*) as protocols
from protocols
group by access
order by access;
