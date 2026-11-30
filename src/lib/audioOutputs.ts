/* ============================================================================
   Have the headphones changed since the check passed?

   WHY THIS EXISTS. The headphone check ran before every single session, and
   the PO who went through the app said what that costs:

     "I don't know (not rethorical question, it's really something to discuss
      and agree together) if it's really a good user experience to force the
      people to click always and everytime on both Left and Right ear before
      the button to proceed appears."

   But it ran every session for a reason, written on 2026-11-03 and still
   good: "the headphones are not the same headphones. A person who passed
   this in October on wired earbuds is in November on one borrowed Bluetooth
   earpiece with a flat left side, and a treatment that moves between the
   ears does nothing at all for them."

   Both are right, and the owner's answer is the one that keeps both: check
   ONCE on this device, and again when the output actually changes. That
   second half is what this file is for.

   HOW IT DETECTS A CHANGE, and how reliable each half is.

   · `devicechange` on `navigator.mediaDevices` fires when an output appears
     or disappears — wired headphones plugged in or pulled out, a Bluetooth
     pair connected or dropped. No permission needed, and it is the
     workhorse: it catches the change AT THE MOMENT it happens, even mid-app.
   · a FINGERPRINT of the outputs, stored with the pass and compared on the
     next one. This catches a swap made while the app was closed, which the
     event cannot see. Without microphone permission most browsers hand back
     `audiooutput` entries with blank ids and labels, and Safari does not
     list outputs at all — so the fingerprint is often just a count, and
     sometimes nothing at all.

   WHICH IS WHY NEITHER IS TRUSTED ALONE. The fingerprint is compared only
   when BOTH sides are known: `UNKNOWN` never counts as a change, because
   "we could not look" is not "it is different", and a check demanded on
   every session by a browser that cannot answer is the behaviour this was
   meant to end. And because detection is imperfect by construction, the
   pre-session card always offers to run the check again by hand — that is
   the honest escape hatch, and it costs one line of interface.

   Pure except for `fingerprintOutputs`, which asks the browser. Asserted in
   tools/test-audio-outputs.ts.
   ============================================================================ */

/** What we store when the browser will not say. Never compares as a change. */
export const UNKNOWN_OUTPUTS = 'unknown'

/**
 * A short string standing for "the audio outputs this device has now".
 *
 * Deliberately coarse. It is a count plus whatever stable ids the browser is
 * willing to give without a permission prompt — never a label, because
 * labels are device names and this is written to a person's own browser
 * storage, not because it would leak anywhere, but because there is no
 * reason to keep "Marco's AirPods" to answer a yes/no question.
 */
export async function fingerprintOutputs(): Promise<string> {
  try {
    const md = navigator.mediaDevices
    if (!md || typeof md.enumerateDevices !== 'function') return UNKNOWN_OUTPUTS
    const all = await md.enumerateDevices()
    const outs = all.filter((d) => d.kind === 'audiooutput')
    if (!outs.length) return UNKNOWN_OUTPUTS
    /* Sorted, so the browser's own ordering cannot look like a change. */
    const ids = outs
      .map((d) => (d.deviceId || '').trim())
      .filter((id) => id !== '')
      .sort()
    return `${outs.length}:${ids.join(',')}`
  } catch {
    /* A sandboxed frame, or a browser that refuses the call. */
    return UNKNOWN_OUTPUTS
  }
}

/**
 * Whether two fingerprints are a REAL change.
 *
 * `UNKNOWN` on either side is not: a browser that cannot answer must not
 * send somebody back through the check every session, which is the thing
 * being fixed.
 */
export function outputsChanged(before: string | null | undefined, now: string): boolean {
  if (!before || before === UNKNOWN_OUTPUTS) return false
  if (now === UNKNOWN_OUTPUTS) return false
  return before !== now
}

export interface StereoPass {
  /** When the check last passed on this device. Null = never. */
  checkedAt: number | null
  /** The outputs as they were then. */
  outputs?: string | null
  /** Set when a `devicechange` has been seen since that pass. */
  outputsMovedAt?: number | null
}

/**
 * Does the check have to run before this session?
 *
 * Four yeses, and they are all "we do not know that the headphones are the
 * ones that passed":
 *
 *   · it has never passed on this device;
 *   · an output appeared or disappeared since it did;
 *   · the outputs are not the ones it passed with;
 *   · the person asked for it (`again`), from the pre-session card.
 */
export function needsStereoCheck(
  pass: StereoPass,
  outputsNow: string,
  again = false,
): boolean {
  if (again) return true
  if (!pass.checkedAt) return true
  if (pass.outputsMovedAt && pass.outputsMovedAt > pass.checkedAt) return true
  return outputsChanged(pass.outputs, outputsNow)
}

/**
 * Call the handler whenever an audio output appears or disappears.
 *
 * Returns the unsubscribe. A browser without the event simply never calls
 * back, and the fingerprint comparison is what covers that case.
 */
export function onOutputsChanged(fn: () => void): () => void {
  try {
    const md = navigator.mediaDevices
    if (!md || typeof md.addEventListener !== 'function') return () => undefined
    md.addEventListener('devicechange', fn)
    return () => {
      try { md.removeEventListener('devicechange', fn) } catch { /* gone */ }
    }
  } catch {
    return () => undefined
  }
}
