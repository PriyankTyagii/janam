/**
 * Demo mode: replays a sample night shift (1 hour = 10 seconds) through the same
 * engine, alerts and speech as live use. Needs no microphone and no API keys.
 *
 * Story: Bed 2 has been labouring slowly since before the demo starts. Bed 1 is
 * admitted and progresses normally (with a misheard FHR and a self-correction).
 * Bed 2 crosses the alert line, then the action line: the card turns red, the
 * alert is spoken and the referral panel opens.
 */
import { clock, DEMO_FACTOR } from '../lib/clock'
import { resetEngine, handle } from '../engine/engine'
import { navigate, respond, syncWakeWord } from '../engine/voice'
import { stopSpeaking } from '../services/tts'
import { patchUI, ui } from '../store/ui'
import { EMPTY_FIELDS, setWardMode, uid } from '../store/ward'
import type { Patient, ReadingFields, WardState } from '../types'

const H = 3_600_000

export interface DemoStep {
  /** Hours after demo start. */
  at: number
  say: string
}

export const DEMO_STEPS: DemoStep[] = [
  { at: 0.0, say: 'Janam, new patient Bed 1, active labour, chaar centimetre' },
  // No bed number: Janam knows it is answering its own follow-up for Bed 1.
  { at: 0.2, say: 'dhadkan 142, das minute mein do contraction, BP 118 by 76' },
  // ...and it asked how long the contractions last.
  { at: 0.3, say: 'chaalis second' },
  { at: 0.7, say: 'Bed 2, paanch centimetre, dhadkan 138, liquor clear' },
  { at: 1.1, say: 'Bed 1, dhadkan 14' },
  { at: 1.2, say: 'haan' },
  { at: 1.8, say: 'Bed 1, chhe centimetre, dhadkan 140, nahi, 145, teen contraction' },
  { at: 2.4, say: 'Read Bed 2' },
  { at: 3.0, say: 'Bed 2, paanch centimetre, dhadkan 150, das minute mein chaar contraction' },
]

function seed(base: number): WardState {
  const r = (h: number, f: Partial<ReadingFields>) => ({
    ...EMPTY_FIELDS,
    ...f,
    id: uid(),
    time: base + h * H,
    lowConfidence: [],
  })
  const bed2: Patient = {
    id: uid(),
    bed: 2,
    admittedAt: base - 3.5 * H,
    status: 'active',
    announced: [],
    lastReminder: {},
    readings: [
      r(-3.5, { cervical_dilation_cm: 4, fhr_bpm: 136, contractions_per_10min: 2, contraction_duration_sec: 25, maternal_pulse: 84, bp_systolic: 118, bp_diastolic: 76, temperature_c: 36.9, liquor: 'clear', notes: 'Active labour on admission' }),
      r(-2.5, { fhr_bpm: 140, contractions_per_10min: 3 }),
      r(-1.5, { fhr_bpm: 142, maternal_pulse: 86 }),
      r(-0.5, { fhr_bpm: 138, contractions_per_10min: 3, contraction_duration_sec: 30, bp_systolic: 120, bp_diastolic: 78 }),
    ],
  }
  return { patients: [bed2], undo: [], alerts: [] }
}

let cancelled = false

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

async function typeHeard(text: string) {
  for (let i = 1; i <= text.length; i += 2) {
    if (cancelled) return
    patchUI({ heard: text.slice(0, i) })
    await sleep(18)
  }
  patchUI({ heard: text })
}

export async function runDemo() {
  if (ui.get().demo.running) return
  cancelled = false
  stopSpeaking()
  resetEngine()
  const base = Date.now()
  setWardMode('demo', seed(base))
  clock.startVirtual(base, DEMO_FACTOR)
  patchUI({
    demo: { running: true, step: 0, total: DEMO_STEPS.length },
    referralFor: null,
    reply: '',
    heard: '',
    phase: 'idle',
    lastUpdated: null,
  })
  syncWakeWord()
  navigate('#/')

  for (let i = 0; i < DEMO_STEPS.length; i++) {
    const step = DEMO_STEPS[i]
    while (!cancelled && clock.now() < base + step.at * H) await sleep(80)
    if (cancelled) break
    clock.pause()
    try {
      patchUI({ demo: { running: true, step: i + 1, total: DEMO_STEPS.length }, phase: 'listening' })
      await typeHeard(step.say)
      if (cancelled) break
      patchUI({ phase: 'processing' })
      const reply = await handle(step.say)
      if (cancelled) break
      await respond(reply)
    } catch (err) {
      // Never let one step stall the demo on stage.
      console.warn('[janam] demo step failed', step.say, err)
    } finally {
      if (!cancelled) clock.resume()
    }
  }

  clock.pause() // freeze the clock so the finished demo stays readable
  patchUI({ demo: { running: false, step: DEMO_STEPS.length, total: DEMO_STEPS.length }, phase: 'idle' })
  syncWakeWord()
}

/** Leave demo mode and return to the real ward data. */
export function exitDemo() {
  cancelled = true
  stopSpeaking()
  resetEngine()
  clock.stopVirtual()
  setWardMode('live')
  patchUI({ demo: { running: false, step: 0, total: 0 }, referralFor: null, reply: '', heard: '', phase: 'idle' })
  syncWakeWord()
  navigate('#/')
}

export function inDemo(): boolean {
  return clock.isVirtual
}
