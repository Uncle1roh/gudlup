-- ============================================================================
-- Good Loop — SCRIPT 46: the one number the company dashboard really has
--
-- Copy this whole file into the Supabase SQL editor and press Run.
-- Nothing to edit, nothing to uncomment. Safe to re-run.
--
-- ---------------------------------------------------------------------------
-- WHY
--
-- Reported by a PO who enrolled as an HR admin on a brand-new account:
--
--   "When I entered, the platform showed me demo data, like 76 employees
--    enrolled, which is absolutely not correct, I had 0 enrolled at the
--    beginning and then 2."
--
-- It was not demo data. It was arithmetic: the dashboard computed
-- "registered" as 87% of the licence count, and the rest of the panel —
-- sessions, retention, WHO-5, mood, pathway popularity, an industry
-- benchmark — was generated from a seed made out of the company id. Every
-- number on five screens was invented, for every company, always. With 88
-- licences, 87% is 76.
--
-- The client now shows only what it can count and says "not enough data
-- yet" for everything else. This is the function that lets it count the one
-- thing it legitimately can.
--
-- ---------------------------------------------------------------------------
-- WHY A FUNCTION, AND WHY IT RETURNS A SINGLE INTEGER
--
-- An HR account can read its own company's ROSTER — the addresses it typed
-- in itself — and nothing else about anybody. It has no policy on
-- `profiles`, deliberately: whether a named employee opened an account is
-- not the employer's business (supabase/25-company-roster.sql). So a join
-- would return zero and look exactly like a company where nobody signed up.
--
-- `security definer`, therefore, and as narrow as it can be made:
--
--   · it returns ONE INTEGER — a count, for the caller's own company. No
--     names, no addresses, no ids, no dates, nothing anybody did. There is
--     no shape of answer here that could identify a person;
--   · the company is `my_company_id()`, taken from the caller's own profile.
--     It is not a parameter, so an HR admin cannot ask about a company that
--     is not theirs;
--   · it answers only an HR admin. Anybody else gets 0;
--   · it counts the people who consume a seat: an active `b2c_user` with
--     that company on their profile. The employer's own staff — the HR
--     admin, a clinician — are not employees against the licence count,
--     which is the rule `company_seat_usage()` (script 38) and the roster
--     trigger already use.
--
-- This is the same count the commercial console sees for this company; it
-- is simply readable by the company itself now, for its own row only.
--
-- ---------------------------------------------------------------------------
-- WHAT STILL HAS NO SOURCE
--
-- Sessions, weekly active, 30-day retention, WHO-5, GL-Check dimensions,
-- mood distribution, session frequency, duration preference and pathway
-- popularity. Each needs a real aggregate, computed under the k-anonymity
-- floor (25 — `MIN_COHORT`), and none exists yet. Until one does the
-- dashboard says so on every one of those panels, which is the honest state
-- and the state a sponsor can act on. Inventing them was the bug.
-- ============================================================================

create or replace function hr_company_enrolled_count()
  returns int
  language sql
  stable
  security definer
  set search_path = public
as $$
  select coalesce((
    select count(*)::int
      from profiles p
     where is_hr()
       and my_company_id() is not null
       and p.company_id = my_company_id()
       and p.active
       and p.role::text = 'b2c_user'
  ), 0)
$$;

revoke all on function hr_company_enrolled_count() from public;
grant execute on function hr_company_enrolled_count() to authenticated;

-- ---------------------------------------------------------------------------
-- Tell PostgREST the shape changed
-- ---------------------------------------------------------------------------
notify pgrst, 'reload schema';

-- Run as an admin this prints 0 (an admin is not an HR admin). To check it
-- for real, sign in as the HR account and open the company panel: the
-- Registered card stops showing a number derived from the licence count.
select hr_company_enrolled_count() as enrolled_for_the_caller;
