-- ============================================================================
-- Good Loop — SCRIPT 50: a company can actually SEE and administer the
--                        clinicians on its own list
--
-- Copy this whole file into the Supabase SQL editor and press Run.
-- Nothing to edit, nothing to uncomment. Safe to re-run.
-- Run supabase/49 first (it narrows who may read `company_therapists`).
--
-- ---------------------------------------------------------------------------
-- WHAT WAS REPORTED
--
--   "no aplicativo da empresa, nao aparece a lista de therapeutas, somente a
--    lista dos codigos usados. Um therapeuta tambem consegue se cadastrar
--    duas vezes na mesma empresa. ideal era ter como a empresa de certa forma
--    admnistrar seus psicologos atraves do painel."
--
-- Both halves are in this file, and both were real. Reproduced against a
-- fresh database before being fixed (supabase/tests/company_therapists.sql).
--
-- ---------------------------------------------------------------------------
-- 1. WHY THE PANEL WAS EMPTY, AND WHY THE CODES WERE NOT
--
-- The panel asks for one row per clinician: the name, the registration
-- number and the date they joined. The name is in `profiles` and the number
-- is in `therapists`, so the screen asked PostgREST for
--
--   company_therapists -> therapists!inner -> profiles!inner
--
-- HR may read `company_therapists` — its own company's rows, by policy. It
-- may NOT read `therapists` (own row, or an admin) and it may NOT read
-- `profiles` (own row, or an admin). Those two refusals are correct and stay:
-- an employer has no business reading the clinician table or the people
-- table. But an INNER join to a table you cannot read returns NOTHING, so
-- every row disappeared and the list was empty.
--
-- The codes list survived the same trip because its join to the redeemer's
-- name is OUTER: the row came back, only the name was missing, which is why
-- a used code read "used by a therapist" and never by a person.
--
-- So the fix is not a policy. Opening `profiles` to HR to draw this screen
-- would hand an employer every person row in the database. It is two
-- SECURITY DEFINER functions that answer exactly the question the screen
-- asks, and nothing else — the same shape `public_therapists()` already has
-- for an employee.
--
-- WHAT THEY DELIBERATELY DO NOT RETURN: which employee booked whom, how many
-- sessions anybody had, or one word a clinician wrote. HR sees who is on its
-- list, whether we have approved them yet, and when they joined. The data
-- these functions return has no such field, which is what makes the promise
-- at the foot of that screen true.
-- ---------------------------------------------------------------------------

-- The clinicians on a company's list, with the two things the panel prints.
-- `status` is included because it is the answer to the only question HR can
-- otherwise not answer: a clinician who has redeemed a code but is still in
-- credential review is ON the list and NOT yet bookable, and without this
-- the screen showed a name with no explanation of the silence.
create or replace function hr_company_therapists(p_company text default null)
  returns table (
    id       uuid,
    name     text,
    crp      text,
    status   text,
    added_at timestamptz
  )
  language plpgsql stable security definer set search_path = public as $$
declare
  v_co text := coalesce(nullif(trim(coalesce(p_company, '')), ''), my_company_id());
begin
  -- An admin may ask about any company; HR may ask about its own and no
  -- other. A company id in the argument is never trusted on its own.
  if not (is_admin() or (is_hr() and v_co is not null and v_co = my_company_id())) then
    raise exception 'only the company itself, or a goodloop admin'
      using errcode = 'P0001', hint = 'HR_ONLY';
  end if;
  if v_co is null then return; end if;

  return query
    select p.id, p.name, t.crp, t.status::text, ct.added_at
      from company_therapists ct
      join therapists t on t.id = ct.therapist_id
      join profiles p on p.id = t.id
     where ct.company_id = v_co
     order by p.name;
end $$;

-- The activation codes a company has issued, WITH the name of the clinician
-- who redeemed each one. The table itself is already readable by its own HR;
-- what was not was the name, for the reason above.
create or replace function hr_therapist_activation_codes(p_company text default null)
  returns table (
    code         text,
    created_at   timestamptz,
    created_by   text,
    used_by      uuid,
    used_by_name text,
    used_at      timestamptz,
    revoked_at   timestamptz
  )
  language plpgsql stable security definer set search_path = public as $$
declare
  v_co text := coalesce(nullif(trim(coalesce(p_company, '')), ''), my_company_id());
begin
  if not (is_admin() or (is_hr() and v_co is not null and v_co = my_company_id())) then
    raise exception 'only the company itself, or a goodloop admin'
      using errcode = 'P0001', hint = 'HR_ONLY';
  end if;
  if v_co is null then return; end if;

  return query
    select c.code, c.created_at, c.created_by, c.used_by, p.name, c.used_at, c.revoked_at
      from therapist_activation_codes c
      left join profiles p on p.id = c.used_by
     where c.company_id = v_co
     order by c.created_at desc;
end $$;

-- ---------------------------------------------------------------------------
-- 2. THE SAME CLINICIAN, A SECOND CODE FROM THE SAME COMPANY
--
-- `company_therapists` is keyed on (company, therapist), so a second code
-- never created a second row — the `on conflict do nothing` saw to that. What
-- it DID do was mark that second code used, and report success. So the
-- company's own screen showed two codes spent for one clinician, which reads
-- exactly like the same person registered twice, and a code the company
-- could have given to somebody else was gone.
--
-- A code is now refused where the pair already exists, and left UNUSED:
--
--   · ALREADY_ON_LIST — a different, unused code, for a company this
--     clinician is already on. Nothing is consumed; the clinician is told
--     they are already there, which is the true answer.
--   · the clinician's OWN code, re-entered, still answers OK. That is not a
--     duplicate: it is somebody pressing the button twice, or coming back to
--     a code they already used, and it must stay idempotent.
-- ---------------------------------------------------------------------------
create or replace function redeem_therapist_activation(p_code text)
  returns text language plpgsql security definer set search_path = public as $$
declare
  v_row therapist_activation_codes%rowtype;
  v_therapist uuid;
begin
  select t.id into v_therapist
    from therapists t join profiles p on p.id = t.id
   where p.auth_uid = auth.uid();
  if v_therapist is null then return 'NOT_A_THERAPIST'; end if;

  select * into v_row from therapist_activation_codes
   where upper(code) = upper(trim(p_code)) for update;
  if v_row.code is null then return 'UNKNOWN'; end if;
  if v_row.revoked_at is not null then return 'REVOKED'; end if;
  if v_row.used_at is not null and v_row.used_by <> v_therapist then return 'ALREADY_USED'; end if;

  -- Already on this company's list. Said plainly, and the code stays unused
  -- so the company can still give it to somebody else. The clinician's own
  -- code is not caught by this: re-entering it is idempotent.
  if v_row.used_by is distinct from v_therapist
     and exists (
       select 1 from company_therapists
        where company_id = v_row.company_id and therapist_id = v_therapist
     )
  then
    return 'ALREADY_ON_LIST';
  end if;

  insert into company_therapists (company_id, therapist_id)
       values (v_row.company_id, v_therapist)
  on conflict do nothing;

  update therapist_activation_codes
     set used_by = v_therapist, used_at = now()
   where code = v_row.code;

  return 'OK:' || v_row.company_id;
end $$;

-- ---------------------------------------------------------------------------
-- 3. THE GLCP NUMBER, WHICH NEVER REACHED US
--
-- The clinician's registration asked for it and kept it in that browser's own
-- storage. So the one person who needs it -- the reviewer cross-validating it
-- with the training platform -- never saw it, and it was lost with the
-- browser. It is a column now, written by the same function that writes the
-- register and the region.
-- ---------------------------------------------------------------------------
alter table therapists add column if not exists glcp_number text;

-- ---------------------------------------------------------------------------
-- Tell PostgREST the shape changed
-- ---------------------------------------------------------------------------
notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------------
-- What this looks like on your own data
-- ---------------------------------------------------------------------------

-- Every company on the therapist contract, how many clinicians are on its
-- list, and how many of those we have actually approved. The third column is
-- the one that matters: it is what its employees can book today.
select c.id,
       c.name,
       count(ct.therapist_id)                                     as on_the_list,
       count(ct.therapist_id) filter (where t.status = 'approved') as bookable_today
  from companies c
  left join company_therapists ct on ct.company_id = c.id
  left join therapists t on t.id = ct.therapist_id
 where c.convention_type = 'self-use-plus'
 group by c.id, c.name
 order by bookable_today, c.name;

-- Codes spent on a clinician who was already on that company's list. These
-- are the duplicates the old function let through — the rows that made one
-- person look like two. Nothing needs undoing: the list itself was always
-- correct. Revoke them if you want the codes back on the board.
select c.company_id, c.code, p.name as spent_on, c.used_at
  from therapist_activation_codes c
  join profiles p on p.id = c.used_by
 where c.used_at is not null
   and exists (
     select 1 from therapist_activation_codes earlier
      where earlier.company_id = c.company_id
        and earlier.used_by = c.used_by
        and earlier.used_at < c.used_at
   )
 order by c.company_id, c.used_at;
