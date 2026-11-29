import { describe, expect, it } from 'vitest'
import { evaluateAlerts, newAlerts, patientStatus } from '../src/lib/alerts'
import { lineStatus } from '../src/lib/partograph'
import { findRangeProblem, inRange, suggestFix } from '../src/lib/ranges'
import type { Patient, Reading, ReadingFields } from '../src/types'

const H = 3_600_000
const EMPTY: ReadingFields = {
  cervical_dilation_cm: null, fhr_bpm: null, contractions_per_10min: null, contraction_duration_sec: null,
  maternal_pulse: null, bp_systolic: null, bp_diastolic: null, temperature_c: null, liquor: null, notes: null,
}
let n = 0
function r(hours: number, f: Partial<ReadingFields>): Reading {
  return { ...EMPTY, ...f, id: `r${n++}`, time: hours * H, lowConfidence: [] }
}
function patient(readings: Reading[]): Patient {
  return { id: 'p', bed: 1, admittedAt: 0, status: 'active', readings, announced: [], lastReminder: {} }
}

describe('range checks', () => {
  it('accepts plausible values and rejects others', () => {
    expect(inRange('fhr_bpm', 140)).toBe(true)
    expect(inRange('fhr_bpm', 14)).toBe(false)
    expect(inRange('cervical_dilation_cm', 11)).toBe(false)
    expect(inRange('bp_systolic', 69)).toBe(false)
  })
  it('suggests the likely intended value', () => {
    expect(suggestFix('fhr_bpm', 14)).toBe(140)
    expect(suggestFix('bp_systolic', 1200)).toBe(120)
    expect(suggestFix('cervical_dilation_cm', 14)).toBe(1.4)
  })
  it('finds the first problem', () => {
    expect(findRangeProblem({ fhr_bpm: 14, cervical_dilation_cm: 6 })).toEqual({ field: 'fhr_bpm', heard: 14, suggestion: 140 })
    expect(findRangeProblem({ fhr_bpm: 140 })).toBeNull()
  })
})

describe('partograph lines', () => {
  it('is normal when progress is at least 1 cm/hour', () => {
    expect(lineStatus(patient([r(0, { cervical_dilation_cm: 4 }), r(2, { cervical_dilation_cm: 6 })]))).toBe('normal')
  })
  it('is right of the alert line when progress is slow', () => {
    expect(lineStatus(patient([r(0, { cervical_dilation_cm: 4 }), r(2, { cervical_dilation_cm: 5 })]))).toBe('alert')
  })
  it('crosses the action line 4 hours to the right', () => {
    const p = patient([r(0, { cervical_dilation_cm: 4 }), r(6.5, { cervical_dilation_cm: 6 })])
    expect(lineStatus(p)).toBe('action')
    expect(patientStatus(p)).toBe('red')
  })
  it('starts the alert line from the first reading >= 4 cm', () => {
    const p = patient([r(0, { cervical_dilation_cm: 2 }), r(3, { cervical_dilation_cm: 4 }), r(5, { cervical_dilation_cm: 6 })])
    expect(lineStatus(p)).toBe('normal')
  })
})

describe('alert rules', () => {
  const codes = (p: Patient) => evaluateAlerts(p).map((a) => a.code)
  it('fires on FHR outside 110-160', () => {
    expect(codes(patient([r(0, { fhr_bpm: 105 })]))).toContain('fhr_low')
    expect(codes(patient([r(0, { fhr_bpm: 165 })]))).toContain('fhr_high')
    expect(codes(patient([r(0, { fhr_bpm: 140 })]))).toEqual([])
  })
  it('fires on more than 5 contractions in 10 minutes', () => {
    expect(codes(patient([r(0, { contractions_per_10min: 6 })]))).toContain('tachysystole')
    expect(codes(patient([r(0, { contractions_per_10min: 5 })]))).toEqual([])
  })
  it('fires on BP >= 140/90', () => {
    expect(codes(patient([r(0, { bp_systolic: 140, bp_diastolic: 80 })]))).toContain('bp_high')
    expect(codes(patient([r(0, { bp_systolic: 120, bp_diastolic: 90 })]))).toContain('bp_high')
    expect(codes(patient([r(0, { bp_systolic: 139, bp_diastolic: 89 })]))).toEqual([])
  })
  it('fires on temperature >= 37.5 and meconium', () => {
    expect(codes(patient([r(0, { temperature_c: 37.5 })]))).toContain('temp_high')
    expect(codes(patient([r(0, { liquor: 'meconium' })]))).toContain('meconium')
  })
  it('uses the latest value only', () => {
    expect(codes(patient([r(0, { fhr_bpm: 170 }), r(1, { fhr_bpm: 140 })]))).toEqual([])
  })
  it('does not repeat announced alerts', () => {
    const p = patient([r(0, { liquor: 'meconium' })])
    p.announced.push('meconium')
    expect(newAlerts(p)).toEqual([])
  })
  it('stays silent for delivered women', () => {
    const p = patient([r(0, { fhr_bpm: 90 })])
    p.status = 'delivered'
    expect(evaluateAlerts(p)).toEqual([])
  })
})
