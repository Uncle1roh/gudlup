/* ===========================================================================
   Why an employee does not see the therapist side — READ ONLY

   Nothing here writes anything. Copy the whole file into the Supabase SQL
   editor and press Run; it answers, in order, the four things that have to
   be true before the Terapia stop appears in somebody's app. Read them in
   order and stop at the first one that is wrong.

   THE CHAIN, and which query answers it:

     1 · my_convention() EXISTS. It is created by
         supabase/47-a-company-can-be-corrected.sql. Without it the app has
         nothing to ask, so professional support is off for every employee of
         every company, whatever the console shows. Query 1 prints one row if
         the function is there and NOTHING if it is not.

     2 · the COMPANY ROW says so. `convention_type` is 'self-use' until
         somebody sets it: that is the default, deliberately, because
         upgrading every existing customer in a migration would be a
         contract change made by a script. Query 2 prints the contract of
         every company. The console sets it in Aziende → Modifica → Convenzione.

     3 · the EMPLOYEE CARRIES THE CODE. `profiles.company_id` is the company
         code, written at registration. Query 3 counts the accounts on each
         company, and query 4 lists any account whose code matches no
         company row at all — a typo, or a company that was renamed by
         hand. Those people have an account that opens nothing: no sponsor,
         no professional support, no company challenges.

     4 · THE CODES MATCH EXACTLY. The code is the primary key and it is
         stored uppercase. Query 5 finds any profile holding a code that
         differs from a real company's only by case or by spaces — it would
         resolve to nothing in the app while looking right to a human.

   AND IF ALL FOUR ARE RIGHT: the person's own browser may still be holding
   the old answer. The app reads the contract on every load, so one reload
   after the console was changed is enough.
   =========================================================================== */

-- 1. Does the function exist? One row = yes. No rows = run supabase/47.
select routine_name, security_type
  from information_schema.routines
 where routine_schema = 'public' and routine_name = 'my_convention';

-- 2. Which contract each company is on, and whether the contract is live.
--    'self-use'      the audio library alone
--    'self-use-plus' and sessions with a licensed professional by video
select id            as company_code,
       name,
       convention_type,
       status,
       seats
  from companies
 order by convention_type desc, name;

-- 3. How many accounts carry each company's code, by role.
select p.company_id   as company_code,
       c.name,
       c.convention_type,
       p.role,
       count(*)       as accounts,
       count(*) filter (where p.active) as active
  from profiles p
  left join companies c on c.id = p.company_id
 where p.company_id is not null
 group by 1, 2, 3, 4
 order by 1, 4;

-- 4. Accounts holding a code no company claims. These open nothing.
select p.email, p.role, p.company_id as code_on_the_account, p.created_at
  from profiles p
 where p.company_id is not null
   and not exists (select 1 from companies c where c.id = p.company_id)
 order by p.created_at desc;

-- 5. Codes that differ from a real company's only by case or spacing.
--    Looks right to a person, resolves to nothing in the app.
select p.email, p.company_id as code_on_the_account, c.id as the_real_code
  from profiles p
  join companies c
    on upper(btrim(c.id)) = upper(btrim(p.company_id))
   and c.id <> p.company_id
 order by p.email;

/* ---------------------------------------------------------------------------
   AND IF THE STOP IS THERE BUT THE LIST IS EMPTY

   "Encontrar um terapeuta" shows `public_therapists()`: professionals whose
   credentials were APPROVED in the console and whose account is active. A
   company that has named therapists of its own (Terapeutas, in the employer
   panel) sees only those; a company that has named none sees all of them.
   So an approved list of zero and a company list pointing at somebody not
   yet approved look identical from the app.
   --------------------------------------------------------------------------- */

-- 6. Who can be booked at all.
select t.status, count(*) as therapists, count(*) filter (where p.active) as bookable
  from therapists t join profiles p on p.id = t.id
 group by t.status
 order by t.status;

-- 7. The therapists each company named, and whether they are bookable.
select ct.company_id as company_code, p.name, t.status, p.active
  from company_therapists ct
  join therapists t on t.id = ct.therapist_id
  join profiles p on p.id = t.id
 order by ct.company_id, p.name;

-- 8. WHICH definition of public_therapists() this database is running.
--    Two exist in this repository: the one in setup.sql honours the list a
--    company named in its own panel, and the older one in
--    supabase/5-therapist-booking.sql offers every approved professional to
--    everybody. `create or replace` means the LAST one run is the live one.
--    If the text below does not mention `company_therapists`, the Terapeutas
--    panel is collecting a list that nothing reads. supabase/49 settles it:
--    the list is the whole answer, and a company that registered nobody
--    offers nobody.
select pg_get_functiondef(p.oid) as public_therapists_definition
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'public_therapists';
