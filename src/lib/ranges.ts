import { RANGES, type RangedField } from '../config/clinicalRules'
import type { ReadingFields } from '../types'

export const FIELD_LABEL: Record<RangedField, string> = {
  cervical_dilation_cm: 'dilation',
  fhr_bpm: 'heart rate',
  contractions_per_10min: 'contractions',
  contraction_duration_sec: 'contraction length',
  maternal_pulse: 'pulse',
  bp_systolic: 'BP systolic',
  bp_diastolic: 'BP diastolic',
  temperature_c: 'temperature',
}

export function inRange(field: RangedField, value: number): boolean {
  const [lo, hi] = RANGES[field]
  return value >= lo && value <= hi
}

/**
 * Best guess for what the nurse meant when a value is out of range.
 * 14 for FHR -> 140; 1200 for systolic -> 120; 14 for dilation -> 4.
 */
export function suggestFix(field: RangedField, value: number): number | null {
  const candidates = [value * 10, value / 10, value % 10, Math.round(value / 100)]
  if (field === 'temperature_c' && value > 45) candidates.unshift(Math.round(((value - 32) * 5) / 9 * 10) / 10)
  for (const c of candidates) {
    if (c > 0 && inRange(field, c)) return Math.round(c * 10) / 10
  }
  return null
}

export interface RangeProblem {
  field: RangedField
  heard: number
  suggestion: number | null
}

/** First out-of-range field in a reading, or null if everything is plausible. */
export function findRangeProblem(fields: Partial<ReadingFields>): RangeProblem | null {
  for (const field of Object.keys(RANGES) as RangedField[]) {
    const v = fields[field]
    if (typeof v === 'number' && !inRange(field, v)) {
      return { field, heard: v, suggestion: suggestFix(field, v) }
    }
  }
  return null
}
