import { describe, expect, it } from 'vitest'
import { buildReport, compliance, reportCsv } from '../src/lib/report'
import type { AlertEvent, Patient, Reading, WardState } from '../src/types'

const M = 60_000
const base: Omit<Reading, 'id' | 'time'> = {
  cervical_dilation_cm: null, fhr_bpm: null, contractions_per_10min: null, contraction_duration_sec: null,
  maternal_pulse: null, bp_systolic: null, bp_diastolic: null, temperature_c: null, liquor: null, notes: null, lowConfidence: [],
}
let n = 0
const r = (min: number, f: Partial<Reading>): Reading => ({ ...base, ...f, id: `r${n++}`, time: min * M })
const patient = (readings: Reading[], extra: Partial<Patient> = {}): Patient => ({
  id: 'p1', bed: 4, admittedAt: 0, status: 'active', readings, announced: [], lastReminder: {}, ...extra,
})

describe('compliance', () => {
  it('counts each kept interval and an overdue open interval', () => {
    // FHR at admission (0), 30, 95: two intervals, 30 min on time, 65 min late; 5 min since last is not yet due
    const p = patient([r(0, { fhr_bpm: 140 }), r(30, { fhr_bpm: 138 }), r(95, { fhr_bpm: 142 })])
    expect(compliance(p, 'fhr_bpm', 30, 100 * M)).toEqual({ onTime: 1, due: 2 })
  })
  it('counts an overdue open interval as missed', () => {
    const p = patient([r(0, { fhr_bpm: 140 })])
    expect(compliance(p, 'fhr_bpm', 30, 60 * M)).toEqual({ onTime: 0, due: 1 })
  })
})

describe('shift report', () => {
  const alert = (min: number, ackMin?: number): AlertEvent => ({
    id: `a${min}`, patientId: 'p1', bed: 4, key: `k${min}`, code: 'fhr_high', severity: 'red', message: 'fetal heart rate 172, above 160',
    raisedAt: min * M, raisedReal: 0, notified: [1], ackAt: ackMin !== undefined ? ackMin * M : undefined, ackBy: ackMin !== undefined ? 'Sister Meena' : undefined,
  })
  const state: WardState = {
    patients: [patient([r(0, { fhr_bpm: 140, cervical_dilation_cm: 4, by: 'Sister Meena', transcript: 'new patient bed 4' }), r(20, { fhr_bpm: 172, by: 'Sister Meena', transcript: 'bed 4 dhadkan 172' })])],
    undo: [],
    alerts: [alert(20, 23), alert(40)],
  }
  const rep = buildReport(state, 45 * M)

  it('summarises alerts and response times', () => {
    expect(rep.alerts).toHaveLength(2)
    expect(rep.acknowledged).toBe(1)
    expect(rep.openNow).toBe(1)
    expect(rep.medianAckMinutes).toBe(3)
    expect(rep.doctorNotifications).toBe(2)
    expect(rep.nurses).toEqual(['Sister Meena'])
  })

  it('exports every reading and alert to CSV', () => {
    const csv = reportCsv(rep)
    const lines = csv.split('\n')
    expect(lines[0]).toMatch(/^type,time,bed,nurse/)
    expect(lines.filter((l) => l.startsWith('reading'))).toHaveLength(2)
    expect(lines.filter((l) => l.startsWith('alert'))).toHaveLength(2)
    expect(csv).toContain('Sister Meena')
    expect(csv).toContain('bed 4 dhadkan 172')
  })
})
