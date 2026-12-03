/* ============================================================================
   The two registers a goodloop clinician can be on

   A Brazilian regional council (CRP, numbered by region) or an Italian Ordine
   (named by region). Which one is the first thing a reviewer needs to know
   and the first thing the person's profile prints (PRF-1 / PRF-1-IT).

   These lists lived inside `workspace/Onboarding.tsx`, which was the only
   screen that asked. The door asks now (owner, 2026-12-03), and that screen
   is the way back for an account that arrives without a document — so both
   read the same two lists from here, because a region the door accepts and
   the screen behind it does not is a form that cannot be completed.
   ============================================================================ */

/** CRP regions: the councils are numbered, 01–24. */
export const CRP_REGIONS = [
  '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12',
  '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23', '24',
]

/** The Ordine's regions, as they are written. */
export const ORDINE_REGIONS = [
  'Abruzzo', 'Basilicata', 'Calabria', 'Campania', 'Emilia-Romagna',
  'Friuli Venezia Giulia', 'Lazio', 'Liguria', 'Lombardia', 'Marche',
  'Molise', 'Piemonte', 'Puglia', 'Sardegna', 'Sicilia', 'Toscana',
  'Trentino-Alto Adige', 'Umbria', "Valle d'Aosta", 'Veneto',
]

/** Where a clinician on this register practises from (D-12). */
export function practiceCountryFor(registry: 'CRP' | 'Ordine'): 'BR' | 'IT' {
  return registry === 'CRP' ? 'BR' : 'IT'
}
