/**
 * A 200-bed test ward with plausible, varied labours, for showing and testing scale.
 * Loaded into the demo ward only; the real ward is never touched.
 */
import { evaluateAlerts } from '../lib/alerts'
import { clock } from '../lib/clock'
import { resetEngine } from '../engine/engine'
import { navigate, syncWakeWord } from '../engine/voice'
import { patchUI } from '../store/ui'
import { EMPTY_FIELDS, setWardMode, uid } from '../store/ward'
import type { AlertEvent, Patient, Reading, WardState } from '../types'

const H = 3_600_000

/** Small deterministic PRNG so the test ward is the same every time. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

export function makeStressWard(n = 200, now = Date.now()): WardState {
  const rand = rng(42)
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)]
  const patients: Patient[] = []
  const alerts: AlertEvent[] = []
  for (let bed = 1; bed <= n; bed++) {
    // Most labours are normal; about 1 in 8 has one problem, about 1 in 12 is slow.
    const roll = rand()
    const problem = roll < 0.12 ? pick(['fhr_high', 'fhr_low', 'bp', 'fever', 'meconium'] as const) : null
    const slow = roll >= 0.12 && roll < 0.2
    const hoursIn = 0.5 + rand() * (slow ? 8 : 5)
    const admittedAt = now - hoursIn * H
    const rate = slow ? pick([0.4, 0.55, 0.7]) : pick([1, 1.1, 1.2, 1.4])
    const d0 = pick([4, 4, 4, 5])
    const fhrBase = problem === 'fhr_high' ? 168 : problem === 'fhr_low' ? 104 : pick([132, 136, 140, 144, 148])
    const readings: Reading[] = []
    for (let t = 0; t <= hoursIn; t += 0.5) {
      const r: Reading = { ...EMPTY_FIELDS, id: uid(), time: admittedAt + t * H, lowConfidence: [], by: pick(['Sister Meena', 'Sister Kavya', 'Nurse Anjali']) }
      r.fhr_bpm = Math.round(fhrBase + (rand() - 0.5) * 6)
      r.contractions_per_10min = Math.min(5, Math.max(1, Math.round(2 + t / 3)))
      r.contraction_duration_sec = 25 + Math.round(t * 3)
      r.maternal_pulse = 78 + Math.round(rand() * 14)
      if (t === 0 || Number.isInteger(t / 4)) {
        r.cervical_dilation_cm = Math.min(9.5, Math.round((d0 + rate * t) * 2) / 2)
        r.bp_systolic = problem === 'bp' ? 148 : pick([110, 114, 118, 120, 124])
        r.bp_diastolic = problem === 'bp' ? 96 : pick([70, 74, 76, 80])
        r.temperature_c = problem === 'fever' ? 38.1 : pick([36.7, 36.9, 37, 37.1])
        r.liquor = problem === 'meconium' ? 'meconium' : 'clear'
      }
      readings.push(r)
    }
    const p: Patient = { id: uid(), bed, admittedAt, status: 'active', readings, announced: [], lastReminder: {} }
    const raised = evaluateAlerts(p)
    p.announced = raised.map((a) => a.key)
    for (const a of raised) {
      const at = readings[readings.length - 1].time
      const acked = rand() < 0.6
      alerts.push({
        id: uid(), patientId: p.id, bed, key: a.key, code: a.code, severity: a.severity, message: a.message,
        raisedAt: at, raisedReal: Date.now() - (now - at), notified: [Date.now()],
        ...(acked ? { ackAt: at + (1 + rand() * 9) * 60_000, ackBy: pick(['Sister Meena', 'Sister Kavya']) } : {}),
      })
    }
    patients.push(p)
  }
  return { patients, undo: [], alerts }
}

export function loadStressWard(n = 200) {
  resetEngine()
  const now = Date.now()
  clock.startVirtual(now, 1)
  setWardMode('demo', makeStressWard(n, now))
  patchUI({ demo: { running: false, step: 0, total: 0 }, referralFor: null, reply: '', heard: '', phase: 'idle' })
  syncWakeWord()
  navigate('#/')
}
