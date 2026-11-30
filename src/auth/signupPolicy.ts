/* ============================================================================
   Who may create a listener account

   THE RULE, for the pilot: nobody creates an employee account on their own.
   An account needs a company code AND an address the company has approved
   in its own panel. Asked for by the owner (2025-11-30), on the PO's report:

     "We should make it mandatory for a user to have an email assigned by HR
      Admin and him/her having a company code at registration."

   WHY IT IS A CONSTANT AND NOT A BUILD VARIABLE. The dangerous direction is
   obvious: a variable nobody remembers to set on the next deployment opens
   the door silently, and the first sign of it is a stranger with an account.
   A constant has to be edited by somebody who reads this paragraph, which is
   the point of writing it.

   WHAT THIS DOES NOT TOUCH.

   · ACCOUNTS THAT ALREADY EXIST. "Deixe todas as contas atuais com acesso" —
     the rule is a gate on creating an account, not a sweep. Nobody is cut
     off, nothing is migrated, and a person who already signed in without a
     company goes on using the app exactly as before. The database trigger
     (supabase/48) is on INSERT for the same reason.
   · THE HR ADMIN, who registers through the company door. They are the
     employer's own staff, they are not on the employee roster, and they are
     the person who BUILDS that roster — requiring them to be on it first
     would mean no company could ever be set up.
   · THE CLINICIAN, who has no company at all: they are approved by a
     goodloop credential review and join a company's bookable list later, by
     redeeming an activation code.
   · the admin and commercial doors, which are provisioned by hand.

   THE TWO HALVES ARE BOTH CHECKED IN THE DATABASE. This module is what the
   FORM uses to explain itself — to ask for the code, to say which company it
   opens, and to say plainly when an address is not on the list. The rule
   itself is `company_email_status` and the trigger in supabase/48, because a
   check that lives in a browser is a suggestion.
   ============================================================================ */

import type { CompanyEmailStatus } from '../data/provider'

/**
 * Whether a person may create a LISTENER account with no company behind it.
 *
 * False for the pilot. Setting it true reopens individual sign-up, and
 * whoever does that should also put the invitation to it back on the public
 * site (`src/public/`) and relax the trigger in supabase/48 — the form alone
 * does not decide this.
 */
export const OPEN_SELF_SIGNUP = false

/** Whether the listener door must ask for a company code at all. */
export function companyCodeRequired(): boolean {
  return !OPEN_SELF_SIGNUP
}

/**
 * Whether this address may register against this company, from the roster
 * answer.
 *
 * `'no-roster'` is the interesting one. It means the company exists and has
 * approved nobody — and it used to be a PASS, because it was the behaviour
 * every tenant had before approved-address lists existed: the code alone
 * opened the app. Under the pilot rule it is a refusal, because "be on the
 * company's list" cannot be satisfied by a company that has no list. The
 * person is told to ask their HR contact, which is the only thing that can
 * actually fix it, and the company panel says the same thing to HR from the
 * other side ("the list is empty, so the code alone opens the app").
 */
export function rosterAllows(status: CompanyEmailStatus): boolean {
  if (OPEN_SELF_SIGNUP) return status !== 'denied'
  return status === 'ok'
}
