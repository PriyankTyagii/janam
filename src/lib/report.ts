/**
 * Shift report for accountability: what was recorded, by whom, whether checks were on
 * schedule, and how fast every alert was acknowledged. Plain code, no AI.
 */
import { OBSERVATION_SCHEDULE } from '../config/clinicalRules'
import type { AlertEvent, FieldKey, Patient, WardState } from '../types'

/** Minutes of grace before a late check counts as missed. PLACEHOLDER: needs clinical review. */
const GRACE_MINUTES: Partial<Record<FieldKey, number>> = { fhr_bpm: 10, cervical_dilation_cm: 30 }

export interface Compliance {
  field: FieldKey
  label: string
  onTime: number
  due: number
}

export interface BedReport {
  patient: Patient
  readings: number
  compliance: Compliance[]
}

export interface ShiftReport {
  from: number
  to: number
  women: number
  delivered: number
  readings: number
  alerts: AlertEvent[]
  acknowledged: number
  openNow: number
  medianAckMinutes: number | null
  slowestAckMinutes: number | null
  doctorNotifications: number
  nurses: string[]
  beds: BedReport[]
  checksOnTime: number
  checksDue: number
}

/**
 * How many scheduled intervals were kept: each gap between consecutive checks (and from the
 * last check to the end of the window, while she is still in labour) counts as one due check.
 */
export function compliance(p: Patient, field: FieldKey, everyMinutes: number, to: number): { onTime: number; due: number } {
  const times = p.readings.filter((r) => r[field] !== null && r[field] !== undefined).map((r) => r.time)
  const end = p.status === 'active' ? to : (p.delivery?.at ?? to)
  const limit = (everyMinutes + (GRACE_MINUTES[field] ?? 0)) * 60_000
  const points = [p.admittedAt, ...times.filter((t) => t > p.admittedAt)]
  let onTime = 0
  let due = 0
  for (let i = 1; i < points.length; i++) {
    due++
    if (points[i] - points[i - 1] <= limit) onTime++
  }
  // The open interval since the last check counts only once it is overdue.
  if (end - points[points.length - 1] > limit) due++
  return { onTime, due }
}

const TRACKED = OBSERVATION_SCHEDULE.filter((s) => s.field === 'fhr_bpm' || s.field === 'cervical_dilation_cm')

export function buildReport(s: WardState, to: number, hours = 12): ShiftReport {
  const from = to - hours * 3_600_000
  const inWindow = s.patients.filter((p) => p.status !== 'closed' && (p.status === 'active' || (p.delivery?.at ?? 0) >= from || p.admittedAt >= from))
  const alerts = (s.alerts ?? []).filter((a) => a.raisedAt >= from && inWindow.some((p) => p.id === a.patientId))
  const acked = alerts.filter((a) => a.ackAt)
  const ackMins = acked.map((a) => (a.ackAt! - a.raisedAt) / 60_000).sort((a, b) => a - b)
  const median = ackMins.length ? ackMins[Math.floor(ackMins.length / 2)] : null
  const beds: BedReport[] = inWindow
    .sort((a, b) => a.bed - b.bed)
    .map((p) => ({
      patient: p,
      readings: p.readings.filter((r) => r.time >= from).length,
      compliance: TRACKED.map((t) => ({ field: t.field, label: t.label, ...compliance(p, t.field, t.everyMinutes, to) })),
    }))
  const nurses = new Set<string>()
  for (const p of inWindow) for (const r of p.readings) if (r.by) nurses.add(r.by)
  for (const a of alerts) if (a.ackBy) nurses.add(a.ackBy)
  const all = beds.flatMap((b) => b.compliance)
  return {
    from,
    to,
    women: inWindow.length,
    delivered: inWindow.filter((p) => p.status === 'delivered').length,
    readings: beds.reduce((n, b) => n + b.readings, 0),
    alerts,
    acknowledged: acked.length,
    openNow: alerts.filter((a) => !a.ackAt && !a.retractedAt && inWindow.find((p) => p.id === a.patientId)?.status === 'active').length,
    medianAckMinutes: median,
    slowestAckMinutes: ackMins.length ? ackMins[ackMins.length - 1] : null,
    doctorNotifications: alerts.reduce((n, a) => n + a.notified.length, 0),
    nurses: [...nurses],
    beds,
    checksOnTime: all.reduce((n, c) => n + c.onTime, 0),
    checksDue: all.reduce((n, c) => n + c.due, 0),
  }
}

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const iso = (t: number | undefined) => (t ? new Date(t).toISOString() : '')

/** Every reading and every alert, one row each, for hospital records. */
export function reportCsv(r: ShiftReport): string {
  const rows: unknown[][] = [
    ['type', 'time', 'bed', 'nurse', 'dilation_cm', 'fhr_bpm', 'contractions_per_10min', 'duration_sec', 'pulse', 'bp', 'temp_c', 'liquor', 'alert', 'severity', 'doctor_notified', 'acknowledged_at', 'acknowledged_by', 'heard'],
  ]
  for (const b of r.beds) {
    for (const x of b.patient.readings.filter((x) => x.time >= r.from)) {
      rows.push(['reading', iso(x.time), b.patient.bed, x.by, x.cervical_dilation_cm, x.fhr_bpm, x.contractions_per_10min, x.contraction_duration_sec, x.maternal_pulse,
        x.bp_systolic != null ? `${x.bp_systolic}/${x.bp_diastolic ?? ''}` : '', x.temperature_c, x.liquor, '', '', '', '', '', x.transcript])
    }
  }
  for (const a of r.alerts) {
    rows.push(['alert', iso(a.raisedAt), a.bed, '', '', '', '', '', '', '', '', '', a.message, a.severity, a.notified.map((t) => iso(t)).join(' '), iso(a.ackAt), a.ackBy, ''])
  }
  rows.sort((x, y) => (x[0] === 'type' ? -1 : y[0] === 'type' ? 1 : String(x[1]).localeCompare(String(y[1]))))
  return rows.map((row) => row.map(csvCell).join(',')).join('\n')
}
