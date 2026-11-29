/**
 * Demo mode: replays a sample night shift (1 hour = 10 seconds) through the same engine,
 * alerts and speech as live use. Needs no microphone and no API keys. With the
 * pre-recorded clips in public/demo-audio it plays as a real conversation: the nurse in one
 * human voice, Janam in another.
 *
 * Story: Bed 2 has laboured slowly since before the demo starts; Bed 3 is nearly fully
 * dilated. Bed 1 is admitted and the demo walks through every feature on the way to
 * Bed 2 crossing the action line, the alert being acknowledged, Bed 3 delivering and the
 * shift report.
 */
import { clock, DEMO_FACTOR } from '../lib/clock'
import { resetEngine, handle } from '../engine/engine'
import { navigate, respond, syncWakeWord } from '../engine/voice'
import { speakNurse, stopSpeaking } from '../services/tts'
import { patchUI, ui } from '../store/ui'
import { EMPTY_FIELDS, setWardMode } from '../store/ward'
import type { Patient, ReadingFields, WardState } from '../types'

const H = 3_600_000

export interface DemoStep {
  /** Hours after demo start (virtual). */
  at: number
  /** What the nurse says, as the recogniser would write it. */
  say: string
  /** The same line written for the nurse's voice (Devanagari reads naturally in Hindi). */
  voice: string
  /** On-screen caption for the audience: what this step shows. */
  note: string
  /** Screen to show before the step. */
  show?: string
}

export const DEMO_STEPS: DemoStep[] = [
  {
    at: 0.0,
    say: 'Janam, new patient Bed 1, active labour, chaar centimetre',
    voice: 'जनम, न्यू पेशेंट बेड 1, एक्टिव लेबर, चार सेंटीमीटर',
    note: 'Admit by voice. Janam starts the partograph and asks for the baseline checks still missing.',
  },
  {
    at: 0.1,
    say: 'dhadkan 142, das minute mein do contraction, BP 118 by 76',
    voice: 'धड़कन 142, दस मिनट में दो कॉन्ट्रैक्शन, बीपी 118 बाय 76',
    note: 'No bed number needed: Janam knows she is answering its question about Bed 1.',
  },
  {
    at: 0.2,
    say: 'chaalis second',
    voice: 'चालीस सेकंड',
    note: 'Contractions without a duration? Janam asked. Now the reading is complete.',
  },
  {
    at: 0.8,
    say: 'Bed 2, paanch centimetre, dhadkan 138, liquor clear',
    voice: 'बेड 2, पाँच सेंटीमीटर, धड़कन 138, लिकर क्लियर',
    note: 'Bed 2 is progressing slowly: right of the alert line. The card turns amber and Janam says so.',
  },
  {
    at: 0.9,
    say: 'skip',
    voice: 'स्किप',
    note: 'She can skip the overdue checks for now. Janam will not nag again for 10 minutes.',
  },
  {
    at: 1.3,
    say: 'Bed 1, dhadkan 14',
    voice: 'बेड 1, धड़कन 14',
    note: 'A baby’s heart rate of 14 is impossible. Janam asks back instead of saving it.',
  },
  {
    at: 1.4,
    say: 'haan',
    voice: 'हाँ',
    note: 'Saved only once the nurse confirms.',
  },
  {
    at: 1.6,
    say: 'Bed 1, chhe centimetre, dhadkan 140, nahi, 145, teen contraction, paintalis second',
    voice: 'बेड 1, छह सेंटीमीटर, धड़कन 140, नहीं, 145, तीन कॉन्ट्रैक्शन, पैंतालीस सेकंड',
    note: 'She corrects herself mid-sentence: “140, nahi, 145” keeps the last number.',
  },
  {
    at: 1.9,
    say: 'Bed 2, temperature 39',
    voice: 'बेड 2, टेम्परेचर 39',
    note: 'A wrong entry raises a fever alert…',
  },
  {
    at: 2.0,
    say: 'galat hai',
    voice: 'गलत है',
    note: '…and “galat hai” undoes it. The alert is retracted, but kept in the audit log.',
  },
  {
    at: 2.4,
    say: 'Read Bed 2',
    voice: 'रीड बेड 2',
    note: 'Ask about any bed: Janam reads the latest values and the trend, and opens the live partograph.',
  },
  {
    at: 3.0,
    say: 'Bed 2, paanch centimetre, dhadkan 150, das minute mein chaar contraction',
    voice: 'बेड 2, पाँच सेंटीमीटर, धड़कन 150, दस मिनट में चार कॉन्ट्रैक्शन',
    note: 'Still 5 cm after 6.5 hours: the action line is crossed. The bed turns red, the alert is spoken and the on-call doctor’s phone buzzes.',
  },
  {
    at: 3.1,
    say: 'Bed 2, dekh liya',
    voice: 'बेड 2, देख लिया',
    note: 'The alert stays open until someone answers. “Dekh liya” acknowledges it, and the doctor is told.',
    show: '#/alerts',
  },
  {
    at: 3.4,
    say: 'Bed 3 delivered, 3:40, baby girl, cried at birth',
    voice: 'बेड 3 डिलीवर्ड, तीन चालीस, बेबी गर्ल, क्राइड एट बर्थ',
    note: 'Delivery closes the chart and offers a printable partograph for the case sheet.',
  },
  {
    at: 3.6,
    say: 'Janam, report',
    voice: 'जनम, रिपोर्ट',
    note: 'The shift report: checks on schedule, every alert and how fast it was answered, and who recorded what.',
  },
]

function seed(base: number): WardState {
  let n = 0
  const r = (h: number, f: Partial<ReadingFields>) => ({
    ...EMPTY_FIELDS,
    ...f,
    id: `seed-${n++}`,
    time: base + h * H,
    lowConfidence: [],
    by: 'Sister Kavya',
    transcript: 'Recorded before the demo',
  })
  const bed2: Patient = {
    id: 'demo-bed-2',
    bed: 2,
    admittedAt: base - 3.5 * H,
    status: 'active',
    announced: [],
    lastReminder: {},
    readings: [
      r(-3.5, { cervical_dilation_cm: 4, fhr_bpm: 136, contractions_per_10min: 2, contraction_duration_sec: 25, maternal_pulse: 84, bp_systolic: 118, bp_diastolic: 76, temperature_c: 36.9, liquor: 'clear', notes: 'Active labour on admission' }),
      r(-2.5, { fhr_bpm: 140, contractions_per_10min: 3, contraction_duration_sec: 30 }),
      r(-1.5, { fhr_bpm: 142, maternal_pulse: 86 }),
      r(-0.5, { fhr_bpm: 138, contractions_per_10min: 3, contraction_duration_sec: 30, bp_systolic: 120, bp_diastolic: 78 }),
    ],
  }
  const bed3: Patient = {
    id: 'demo-bed-3',
    bed: 3,
    admittedAt: base - 6 * H,
    status: 'active',
    announced: [],
    lastReminder: {},
    readings: [
      r(-6, { cervical_dilation_cm: 4, fhr_bpm: 140, contractions_per_10min: 3, contraction_duration_sec: 30, maternal_pulse: 82, bp_systolic: 116, bp_diastolic: 74, temperature_c: 37, liquor: 'clear' }),
      r(-4, { cervical_dilation_cm: 6.5, fhr_bpm: 144, contractions_per_10min: 4, contraction_duration_sec: 40, maternal_pulse: 84 }),
      r(-2, { cervical_dilation_cm: 9, fhr_bpm: 142, contractions_per_10min: 4, contraction_duration_sec: 45, bp_systolic: 118, bp_diastolic: 76, temperature_c: 37.1 }),
      r(-0.4, { fhr_bpm: 146, contractions_per_10min: 5, contraction_duration_sec: 50, maternal_pulse: 88 }),
    ],
  }
  // Fill in the 30-minute heart-rate checks a diligent shift would have made before the demo.
  for (const p of [bed2, bed3]) {
    const start = (p.admittedAt - base) / H
    for (let h = start + 0.5; h < -0.1; h += 0.5) {
      const near = p.readings.some((x) => Math.abs(x.time - (base + h * H)) < 0.2 * H)
      if (!near) p.readings.push(r(h, { fhr_bpm: 138 + Math.round(Math.abs(Math.sin(h)) * 8), contractions_per_10min: 3, maternal_pulse: 84 }))
    }
    p.readings.sort((a, b) => a.time - b.time)
  }
  return { patients: [bed2, bed3], undo: [], alerts: [] }
}

let cancelled = false

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

async function typeHeard(text: string) {
  for (let i = 1; i <= text.length; i += 2) {
    if (cancelled) return
    patchUI({ heard: text.slice(0, i) })
    await sleep(22)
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
  patchUI({ demo: { running: true, step: 0, total: DEMO_STEPS.length, note: '' }, referralFor: null, reply: '', heard: '', phase: 'idle', lastUpdated: null })
  syncWakeWord()
  navigate('#/')

  for (let i = 0; i < DEMO_STEPS.length; i++) {
    const step = DEMO_STEPS[i]
    const target = base + step.at * H
    while (!cancelled && clock.now() < target) await sleep(60)
    if (cancelled) break
    clock.pause()
    clock.jumpTo(target) // exact time: every replay says exactly the same thing
    try {
      patchUI({ demo: { running: true, step: i + 1, total: DEMO_STEPS.length, note: step.note }, phase: 'listening', reply: '' })
      if (step.show) {
        patchUI({ referralFor: null })
        navigate(step.show)
      }
      // The nurse speaks (in her own voice when the clip exists) while the words appear.
      await Promise.all([typeHeard(step.say), speakNurse(step.voice)])
      if (cancelled) break
      patchUI({ phase: 'processing' })
      const reply = await handle(step.say)
      if (cancelled) break
      await respond(reply)
      await sleep(350)
    } catch (err) {
      // Never let one step stall the demo on stage.
      console.warn('[janam] demo step failed', step.say, err)
    } finally {
      if (!cancelled) clock.resume()
    }
  }

  clock.pause() // freeze the clock so the finished demo stays readable
  patchUI({ demo: { running: false, step: DEMO_STEPS.length, total: DEMO_STEPS.length, note: '' }, phase: 'idle' })
  syncWakeWord()
}

/** Leave demo mode and return to the real ward data. */
export function exitDemo() {
  cancelled = true
  stopSpeaking()
  resetEngine()
  clock.stopVirtual()
  setWardMode('live')
  patchUI({ demo: { running: false, step: 0, total: 0, note: '' }, referralFor: null, reply: '', heard: '', phase: 'idle' })
  syncWakeWord()
  navigate('#/')
}

export function inDemo(): boolean {
  return clock.isVirtual
}
