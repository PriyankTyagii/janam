import { CLINICAL_RULES as R } from '../config/clinicalRules'
import type { Patient, Reading, ReadingFields } from '../types'

const HOUR = 3_600_000

export interface ActiveStart {
  t0: number
  d0: number
}

/** The first reading at or beyond the active-phase threshold anchors the alert line. */
export function activeStart(p: Patient): ActiveStart | null {
  const r = p.readings.find((x) => x.cervical_dilation_cm !== null && x.cervical_dilation_cm >= R.activePhaseStartCm)
  return r ? { t0: r.time, d0: r.cervical_dilation_cm! } : null
}

export function hoursSince(t0: number, t: number): number {
  return (t - t0) / HOUR
}

export function alertLineAt(start: ActiveStart, h: number): number {
  return Math.min(10, start.d0 + R.alertLineCmPerHour * h)
}

export function actionLineAt(start: ActiveStart, h: number): number {
  return Math.min(10, start.d0 + R.alertLineCmPerHour * (h - R.actionLineOffsetHours))
}

/** Hours (from t0) at which each line reaches 10 cm. */
export function lineEnds(start: ActiveStart) {
  const alertEnd = (10 - start.d0) / R.alertLineCmPerHour
  return { alertEnd, actionEnd: alertEnd + R.actionLineOffsetHours }
}

export type LineStatus = 'none' | 'normal' | 'alert' | 'action' | 'complete'

/** Where the latest dilation sits relative to the alert and action lines. */
export function lineStatus(p: Patient): LineStatus {
  const start = activeStart(p)
  if (!start) return 'none'
  const last = latestWith(p, 'cervical_dilation_cm')
  if (!last) return 'none'
  const d = last.cervical_dilation_cm!
  if (d >= 10) return 'complete'
  const h = hoursSince(start.t0, last.time)
  if (h >= R.actionLineOffsetHours && d <= actionLineAt(start, h) + 1e-9) return 'action'
  if (d < alertLineAt(start, h) - 1e-9) return 'alert'
  return 'normal'
}

export function latestWith(p: Patient, field: keyof ReadingFields): Reading | null {
  for (let i = p.readings.length - 1; i >= 0; i--) {
    const v = p.readings[i][field]
    if (v !== null && v !== undefined) return p.readings[i]
  }
  return null
}

/** Latest known value for every field (carrying forward older values). */
export function latestValues(p: Patient): ReadingFields & { times: Partial<Record<keyof ReadingFields, number>> } {
  const keys: (keyof ReadingFields)[] = [
    'cervical_dilation_cm', 'fhr_bpm', 'contractions_per_10min', 'contraction_duration_sec',
    'maternal_pulse', 'bp_systolic', 'bp_diastolic', 'temperature_c', 'liquor', 'notes',
  ]
  const out: Record<string, unknown> = { times: {} }
  for (const k of keys) {
    const r = latestWith(p, k)
    out[k] = r ? r[k] : null
    if (r) (out.times as Record<string, number>)[k] = r.time
  }
  return out as unknown as ReadingFields & { times: Partial<Record<keyof ReadingFields, number>> }
}

/** Last time anything was recorded for this patient. */
export function lastCheck(p: Patient): number {
  return p.readings.length ? p.readings[p.readings.length - 1].time : p.admittedAt
}

export interface DueFlags {
  fhrDue: boolean
  dilationDue: boolean
}

export function dueFlags(p: Patient, now: number): DueFlags {
  if (p.status !== 'active') return { fhrDue: false, dilationDue: false }
  const fhr = latestWith(p, 'fhr_bpm')
  const dil = latestWith(p, 'cervical_dilation_cm')
  const fhrAge = (now - (fhr?.time ?? p.admittedAt)) / 60_000
  const dilAge = (now - (dil?.time ?? p.admittedAt)) / HOUR
  return {
    fhrDue: fhrAge > R.fhrReminderMinutes,
    dilationDue: dilAge > R.dilationReminderHours,
  }
}
