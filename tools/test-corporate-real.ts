/* ============================================================================
   The company dashboard shows what it knows, and says so when it knows
   nothing (src/corporate/data.ts).

   WHY THIS SUITE EXISTS. Every number on five screens of the company panel
   was generated: "registered" was 87% of the licence count, and sessions,
   retention, WHO-5, the mood distribution, the pathway ranking, the aggregate
   consent figure and an "anonymous industry average" came out of a hash of
   the company id. It ran for every company, always, with no flag in front of
   it, so the first PO to enrol as an HR admin opened a dashboard about a
   company of seventy-six people on the day they had two:

     "the platform showed me demo data, like 76 employees enrolled, which is
      absolutely not correct, I had 0 enrolled at the beginning and then 2."

   The generated version is the DEMO path now. What this suite asserts is
   that the real one invents nothing — not one constant, not one series —
   and that the two paths cannot be confused for each other.

   Run: npx esbuild tools/test-corporate-real.ts --bundle --platform=node \
          --format=cjs --define:import.meta.env='{}' --outfile=<tmp>/cr.cjs \
        && node <tmp>/cr.cjs                                               */

import { demoAggregates, defaultState, realAggregates, buildAggregates } from '../src/corporate/data'
import { cellValue, suppressed, MIN_CELL, type Cell } from '../src/corporate/metrics'

let pass = 0
const fails: string[] = []
function ok(cond: unknown, what: string): void {
  if (cond) { pass += 1; console.log('ok  :', what) } else { fails.push(what); console.log('FAIL:', what) }
}

const state = { ...defaultState(), setupDoneAt: Date.now() }

/* ---------------------------------------------------------- the real one -- */
console.log('\n--- a real company, two people enrolled ---')

const real = realAggregates(state, { enrolled: 2 })

ok(real.hasUsageData === false, 'a real company has no usage aggregate behind it')
ok(real.kpis.enrolled === 2, 'the seats in use are the real count, not a share of the licences')
ok(real.kpis.licences === state.licences, 'the licence count is contractual and comes through unchanged')
ok(real.kpis.registeredDelta === 0, 'no "+34 this month": nothing records when an account was created')

/* The behavioural cells. Every one has a population of zero, which is what
   every reader of a Cell already treats as unpublishable. */
const behavioural: [string, Cell][] = [
  ['active7', real.kpis.active7],
  ['activationPct', real.kpis.activationPct],
  ['weeklyActivePct', real.kpis.weeklyActivePct],
  ['retention30', real.kpis.retention30],
  ['sessions', real.kpis.sessions],
  ['sessionsPerUserWeek', real.kpis.sessionsPerUserWeek],
  ['who5Avg', real.kpis.who5Avg],
  ['glCheckAvg', real.kpis.glCheckAvg],
  ['who5Current', real.wellbeing.who5Current],
]
for (const [name, c] of behavioural) {
  ok(suppressed(c) && cellValue(c) === null, `${name} is withheld, not invented`)
}
ok(
  real.wellbeing.dimensions.every((d) => cellValue(d.current) === null),
  'every GL-Check dimension is withheld',
)
ok(
  real.wellbeing.dimensions.length > 0,
  '…but the dimensions are still NAMED, so the panel says what would be measured',
)

/* No previous period either: a trend arrow against a period nobody measured
   is the same fabrication one step removed. */
ok(
  Object.values(real.kpis.previous).every((v) => v === null),
  'there is no previous period to compare against',
)

/* The series. Empty, because nothing computes them — and the screens check
   `hasUsageData` before drawing a chart from them. */
const series: [string, unknown[]][] = [
  ['registrationSeries', real.engagement.registrationSeries],
  ['activeSeries', real.engagement.activeSeries],
  ['sessionsByWeek', real.engagement.sessionsByWeek],
  ['frequency', real.engagement.frequency],
  ['durationSplit', real.engagement.durationSplit],
  ['pathways', real.engagement.pathways],
  ['who5Series', real.wellbeing.who5Series],
  ['moodSeries', real.wellbeing.moodSeries],
  ['benchmark', real.wellbeing.benchmark],
]
for (const [name, arr] of series) {
  ok(arr.length === 0, `${name} is empty, not a generated curve`)
}
ok(real.wellbeing.moodCurrent === null && real.wellbeing.moodRespondents === 0, 'no mood distribution')
ok(real.wellbeing.benchmark.length === 0, 'no industry benchmark: there is no industry dataset behind this product')

/* SPN-04 holds on both paths. */
ok(real.professionalSupport === null, 'never a separate figure for professionally guided use (SPN-04)')

/* ---- unknown is not zero ------------------------------------------------ */
console.log('\n--- the count could not be read ---')

const unknown = realAggregates(state, { enrolled: null })
ok(unknown.kpis.enrolled === null, 'a count that could not be read stays null')
ok(cellValue(unknown.kpis.registered) === null, '…and is not published as 0 registered')

/* ---- the alerts are facts, not figures --------------------------------- */
console.log('\n--- alerts ---')

ok(
  !unknown.alerts.some((a) => a.kind === 'licences'),
  'no "licenses are in use" alert when the usage is unknown — it used to fire off the fabricated 87%, for every company',
)
const full = realAggregates({ ...state, licences: 2 }, { enrolled: 2 })
ok(
  full.alerts.some((a) => a.kind === 'licences'),
  '…and it does fire when the real count really is at the limit',
)
const expiring = realAggregates({ ...state, conventionEnd: Date.now() + 10 * 86_400_000 }, { enrolled: 2 })
ok(
  expiring.alerts.some((a) => a.kind === 'renewal'),
  'the renewal notice is a contractual date and survives',
)

/* ---- the two paths are different ---------------------------------------- */
console.log('\n--- demo vs real ---')

const demo = demoAggregates(state, 189)
ok(demo.hasUsageData === true, 'the demo path declares that it has data')
ok(cellValue(demo.kpis.sessions) !== null, 'the demo path has the numbers a walkthrough needs')
ok(demo.wellbeing.benchmark.length > 0, '…including its benchmark')
ok(
  demo.kpis.enrolled !== real.kpis.enrolled,
  'and the two paths do not agree about anything, which is the point',
)

/* `buildAggregates` is the only door, and with no demo flag set (this suite
   is bundled with an empty import.meta.env) it must choose the real one. */
const chosen = buildAggregates(state, { enrolled: 2 })
ok(chosen.hasUsageData === false, 'buildAggregates picks the real path off a plain build')
ok(chosen.kpis.enrolled === 2, '…and passes the real count through')

/* ---- the threshold is one number ---------------------------------------- */
ok(MIN_CELL === 25, `the k-anonymity floor is 25, as D-08 and the MSA state (it is ${MIN_CELL})`)

console.log(`\n${pass} assertions passed.`)
if (fails.length) {
  console.log(`${fails.length} FAILED:`)
  for (const f of fails) console.log('  -', f)
  process.exit(1)
}
