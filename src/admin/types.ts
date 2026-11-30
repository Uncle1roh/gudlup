/* ============================================================================
   Good Loop — Admin console domain types
   The back-office model: companies (tenants) the platform is rolled out to,
   the users within them, the therapist credential-approval queue, and an
   append-only audit trail of admin actions. These are consumed by the admin
   panel and resolved through the DataProvider (mock today, Supabase when
   provisioned — see docs/DATA_MODEL.sql).
   ============================================================================ */

/** Platform roles. Superset of the auth Role — 'hr_admin' is the company-side
    NR-1 dashboard viewer (built in a later step); 'admin' is platform staff. */
export type UserRole = 'admin' | 'therapist' | 'hr_admin' | 'b2c_user'

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: 'Amministratore',
  therapist: 'Clinico',
  hr_admin: 'HR / referente aziendale',
  b2c_user: 'Dipendente (uso autonomo)',
}

/** A company the platform is deployed to (the corporate-wellbeing tenant). */
import type { ConventionType } from '../data/convention'

export interface Company {
  id: string
  name: string
  /** Who at the company this was sold to: where the access code is sent, and
      the address their HR account is expected to register with. It is a
      CONTACT, not a login — the login is made by the person themselves at
      #hr with the code. */
  contactEmail: string | null
  /** WHERE THE CONTRACT IS, as an ISO 3166-1 alpha-2 code: 'BR' or 'IT',
      the two territories the service is offered in (`legal/market.ts`).

      It belongs to the company and not to whoever registered its HR
      account: the market decides the crisis numbers, the withdrawal
      period, the governing annex of the Terms and the supervisory
      authority, so it cannot be inherited from the country one employee
      happens to live in. Null on a company sold before this field existed;
      the company panel then shows the field empty rather than guessing. */
  country: string | null
  /** How many people this company may register. */
  seats: number
  /** Employees currently provisioned. */
  activeUsers: number
  status: 'active' | 'paused'
  /**
   * WHICH CONTRACT: the audio library alone, or the library plus sessions
   * with a licensed professional by video.
   *
   * This is the switch that puts the Therapy tab in an employee's app. It
   * used to live nowhere near the company: in the built-in registry in
   * `data/convention.ts` and in a build variable, so the only way to give a
   * real customer professional support was to edit an environment variable
   * and redeploy — and every company sold through the console resolved to
   * plain Self Use, for ever, whatever the contract said.
   *
   * Absent on a row written before supabase/47; read through
   * `conventionOf()` so that absent means 'self-use', which is what those
   * companies were already getting.
   */
  conventionType?: ConventionType
  createdAt: number
}

/** The contract a company is on. Absent = Self Use, the status quo. */
export function conventionOf(c: Pick<Company, 'conventionType'> | null | undefined): ConventionType {
  return c?.conventionType === 'self-use-plus' ? 'self-use-plus' : 'self-use'
}

export interface AdminUser {
  id: string
  name: string
  email: string
  role: UserRole
  /** The company this user belongs to (undefined for platform staff). */
  companyId?: string
  active: boolean
  createdAt: number
}

export type CredentialDecision = 'approved' | 'rejected' | 'more_info'
export type CredentialStatus = 'pending' | CredentialDecision

/** A therapist awaiting credential review (CRP/CFP), per the 48h SLA. */
export interface CredentialRequest {
  id: string
  name: string
  email: string
  crp: string
  submittedAt: number
  /** The proof behind the number — what the reviewer actually reads. */
  documents: import('../b2b/credentials').CredentialDoc[]
  status: CredentialStatus
  /** Reviewer reason on reject / request-more. */
  reason?: string
  decidedAt?: number
  /** The reviewer who decided it — an email, as the console knows them. A
      credential review is one person vouching for another's licence; an
      approval with nobody's name on it cannot be answered for later. */
  decidedBy?: string
}

/** One entry in the immutable admin audit trail. */
export interface AuditEvent {
  id: string
  at: number
  actor: string
  action: string
  target?: string
  detail?: string
}
