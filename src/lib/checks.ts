/**
 * What the nurse has not measured yet, or has not measured recently enough.
 * Plain code over the partograph schedule in config/clinicalRules.ts.
 */
import { OBSERVATION_SCHEDULE } from '../config/clinicalRules'
import type { FieldKey, Patient, ReadingFields } from '../types'
import { latestWith } from './partograph'

export interface DueItem {
  field: FieldKey
  label: string
  /** Last time it was recorded, or null if never. */
  lastAt: number | null
  /** Minutes past due (0 when never recorded). */
  overdueMinutes: number
}

/** Observations that are due now, most overdue first (never-recorded first of all). */
export function dueChecks(p: Patient, now: number, exclude: FieldKey[] = []): DueItem[] {
  if (p.status !== 'active') return []
  const out: DueItem[] = []
  for (const s of OBSERVATION_SCHEDULE) {
    if (exclude.includes(s.field)) continue
    const last = latestWith(p, s.field)
    const lastAt = last?.time ?? null
    const age = (now - (lastAt ?? p.admittedAt)) / 60_000
    if (lastAt === null || age > s.everyMinutes) {
      out.push({ field: s.field, label: s.label, lastAt, overdueMinutes: lastAt === null ? 0 : Math.round(age - s.everyMinutes) })
    }
  }
  return out.sort((a, b) => (a.lastAt === null ? -1 : 0) - (b.lastAt === null ? -1 : 0) || b.overdueMinutes - a.overdueMinutes)
}

/** A follow-up question for a reading that is incomplete, e.g. contractions without a duration. */
export type Clarification = 'contraction_duration' | 'bp_diastolic'

export function clarificationFor(fields: Partial<ReadingFields>): Clarification | null {
  if (fields.contractions_per_10min != null && fields.contractions_per_10min > 0 && fields.contraction_duration_sec == null) {
    return 'contraction_duration'
  }
  if (fields.bp_systolic != null && fields.bp_diastolic == null) return 'bp_diastolic'
  return null
}

/** "BP and temperature" / "heart rate, BP and temperature" */
export function joinLabels(labels: string[]): string {
  if (labels.length <= 1) return labels.join('')
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`
}
