-- ============================================================================
-- Good Loop — SCRIPT 48: for the pilot, an employee account belongs to a
--                        company and to an address that company approved
--
-- Copy this whole file into the Supabase SQL editor and press Run.
-- Nothing to edit, nothing to uncomment. Safe to re-run.
--
-- ---------------------------------------------------------------------------
-- WHY
--
-- Asked for by the owner (2025-11-30), on the PO's report:
--
--   "We should make it mandatory for a user to have an email assigned by HR
--    Admin and him/her having a company code at registration."
--
--   "Ele está certo, para o nosso piloto, somente 1 empresa vai usar. Deixe
--    todas as contas atuais com acesso, mas a partir de agora só podem se
--    cadastrar quem tiver um código de empresa e estiver na lista de emails
--    da empresa, através do painel da empresa."
--
-- The form asks for both (src/auth/signupPolicy.ts). This is the half that
-- cannot be bypassed: a check that lives in a browser is a suggestion, and
-- `profiles` is writable by the account that owns the row.
--
-- ---------------------------------------------------------------------------
-- WHAT IT REFUSES, AND WHAT IT DELIBERATELY DOES NOT
--
-- It fires on INSERT of a profile whose role is `b2c_user`, and refuses:
--
--   · no company at all                     → COMPANY_REQUIRED
--   · a company that has approved nobody    → COMPANY_NO_ROSTER
--   · an address that company has not approved → COMPANY_NOT_APPROVED
--
-- NO_ROSTER is a refusal and that is the deliberate part. It means the
-- company exists and its approved-address list is empty, which used to be a
-- PASS — the behaviour every tenant had before those lists existed, where
-- the code alone opened the app. "Be on the company's list" cannot be
-- satisfied by a company that has no list, so it is refused, and the person
-- is told to ask their HR contact. The company panel already tells HR the
-- same thing from the other side: "the list is empty, so the code alone
-- opens the app."
--
-- EVERY ACCOUNT THAT ALREADY EXISTS KEEPS WORKING. This is an INSERT
-- trigger. Nothing is swept, nothing is migrated, and a person who signed up
-- before today without a company goes on using the app exactly as before —
-- which is what was asked for. `profiles_company_roster_guard` (setup.sql)
-- still handles UPDATE, as it did.
--
-- FOUR KINDS OF ACCOUNT ARE NOT TOUCHED, because the rule is about employees:
--
--   · the HR ADMIN (`hr_admin`), who registers through the company door. They
--     are the employer's own staff, they are not on the employee roster, and
--     they are the person who BUILDS that roster — requiring them to be on it
--     first would mean no company could ever be set up;
--   · the CLINICIAN (`therapist`), who has no company: they are approved by a
--     goodloop credential review and join a company's bookable list later by
--     redeeming an activation code;
--   · `admin` and `sales`, provisioned by hand.
--
-- TWO ESCAPE HATCHES, both narrow:
--
--   · `is_admin()` — a Good Loop admin provisioning an account deliberately,
--     from a console that can already read the whole table;
--   · `auth.uid() is null` — nobody is signed in, which in practice is the
--     SERVICE ROLE: the seed and reset tooling (`npm run seed`) and this SQL
--     editor. That key never reaches a browser (docs/ENVIRONMENTS.md), and
--     without this hatch seeding a staging project would fail on its first
--     demo user.
--
-- ---------------------------------------------------------------------------
-- TO REOPEN INDIVIDUAL SIGN-UP
--
-- Two places, and both are needed: `OPEN_SELF_SIGNUP` in
-- src/auth/signupPolicy.ts, and this trigger. Drop it with:
--
--   drop trigger if exists profiles_require_company on profiles;
-- ============================================================================

create or replace function profiles_require_company() returns trigger
  language plpgsql
  security definer
  set search_path = public
as $$
declare
  status text;
begin
  -- Employees only. See the header for the four roles this is not about.
  if coalesce(new.role::text, '') <> 'b2c_user' then return new; end if;

  -- The service role and the SQL editor: nobody is signed in.
  if auth.uid() is null then return new; end if;

  -- A Good Loop admin provisioning an account on purpose.
  if is_admin() then return new; end if;

  if coalesce(trim(new.company_id), '') = '' then
    raise exception 'an account needs the company code your employer gave you'
      using errcode = 'P0001', hint = 'COMPANY_REQUIRED';
  end if;

  status := company_email_status(new.company_id, coalesce(new.email, ''));

  if status = 'NO_ROSTER' then
    raise exception 'this company has not opened its list of approved addresses'
      using errcode = 'P0001', hint = 'COMPANY_NO_ROSTER';
  end if;

  if status <> 'OK' then
    raise exception 'address is not approved for this company'
      using errcode = 'P0001', hint = 'COMPANY_NOT_APPROVED';
  end if;

  return new;
end $$;

-- INSERT only. The UPDATE path is `profiles_company_roster_guard`, which has
-- always refused an unapproved address when an account GAINS a company and
-- never re-checks one it already has.
drop trigger if exists profiles_require_company on profiles;
create trigger profiles_require_company
  before insert on profiles
  for each row execute function profiles_require_company();

-- ---------------------------------------------------------------------------
-- Tell PostgREST the shape changed
-- ---------------------------------------------------------------------------
notify pgrst, 'reload schema';

-- How many accounts exist today with no company. They all keep working; this
-- is just so you know the number before the gate goes up.
select count(*) as employees_with_no_company
from profiles
where role::text = 'b2c_user' and coalesce(trim(company_id), '') = '';

-- And whether the pilot company's list is actually built. Zero here means
-- nobody can register with its code, which is the one thing to check before
-- telling people to sign up.
select c.id, c.name, count(m.email) as approved_addresses
from companies c
left join company_members m on m.company_id = c.id and m.enabled
group by c.id, c.name
order by c.name;
