import { evaluateAlerts } from '../lib/alerts'
import { clock } from '../lib/clock'
import type { Alert, AlertEvent, Delivery, FieldKey, Patient, Reading, ReadingFields, WardState } from '../types'
import { settings } from './settings'
import { createStore, loadJSON, useStore } from './store'

const onDuty = () => settings.get().nurseName.trim() || undefined

const KEYS = { live: 'janam:ward', demo: 'janam:demo' } as const
let mode: keyof typeof KEYS = 'live'

const EMPTY: WardState = { patients: [], undo: [], alerts: [] }

export const ward = createStore<WardState>(loadJSON(KEYS.live, EMPTY), () => KEYS[mode])

export const useWard = () => useStore(ward)

/** Switch between the real ward and the demo ward (separate storage). */
export function setWardMode(next: keyof typeof KEYS, seed?: WardState) {
  mode = next
  ward.set(seed ?? loadJSON(KEYS[next], EMPTY))
}

export function wardMode() {
  return mode
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
}

export const EMPTY_FIELDS: ReadingFields = {
  cervical_dilation_cm: null,
  fhr_bpm: null,
  contractions_per_10min: null,
  contraction_duration_sec: null,
  maternal_pulse: null,
  bp_systolic: null,
  bp_diastolic: null,
  temperature_c: null,
  liquor: null,
  notes: null,
}

export function activePatients(s = ward.get()): Patient[] {
  return s.patients.filter((p) => p.status === 'active').sort((a, b) => a.bed - b.bed)
}

export function activeByBed(bed: number, s = ward.get()): Patient | undefined {
  return s.patients.find((p) => p.bed === bed && p.status === 'active')
}

export function latestByBed(bed: number, s = ward.get()): Patient | undefined {
  return activeByBed(bed, s) ?? [...s.patients].reverse().find((p) => p.bed === bed)
}

function updatePatient(id: string, fn: (p: Patient) => Patient) {
  ward.set((s) => ({ ...s, patients: s.patients.map((p) => (p.id === id ? fn(p) : p)) }))
}

export function admit(bed: number, fields: Partial<ReadingFields>, transcript?: string, at = clock.now()): Patient {
  const existing = activeByBed(bed)
  const p: Patient = {
    id: uid(),
    bed,
    admittedAt: at,
    status: 'active',
    readings: [],
    announced: [],
    lastReminder: {},
  }
  const hasFields = Object.values(fields).some((v) => v !== null && v !== undefined)
  if (hasFields) {
    p.readings.push({ ...EMPTY_FIELDS, ...fields, id: uid(), time: at, lowConfidence: [], transcript, by: onDuty() })
  }
  ward.set((s) => ({
    ...s,
    patients: [...s.patients.map((x) => (x.id === existing?.id ? { ...x, status: 'closed' as const } : x)), p],
    undo: [...s.undo, { kind: 'admit', patientId: p.id, replacedId: existing?.id }],
  }))
  return p
}

export function addReading(
  patientId: string,
  fields: Partial<ReadingFields>,
  lowConfidence: FieldKey[] = [],
  transcript?: string,
  at = clock.now(),
): Reading {
  const r: Reading = { ...EMPTY_FIELDS, ...fields, id: uid(), time: at, lowConfidence, transcript, by: onDuty() }
  ward.set((s) => ({
    ...s,
    patients: s.patients.map((p) => (p.id === patientId ? { ...p, readings: [...p.readings, r] } : p)),
    undo: [...s.undo, { kind: 'reading', patientId, readingId: r.id }],
  }))
  return r
}

export function deliver(patientId: string, d: Omit<Delivery, 'at'>, at = clock.now()) {
  updatePatient(patientId, (p) => ({ ...p, status: 'delivered', delivery: { ...d, at } }))
  ward.set((s) => ({ ...s, undo: [...s.undo, { kind: 'deliver', patientId }] }))
}

/** Revert the last action. Returns the bed affected, or null if nothing to undo. */
export function undoLast(): number | null {
  const s = ward.get()
  const last = s.undo[s.undo.length - 1]
  if (!last) return null
  const p = s.patients.find((x) => x.id === last.patientId)
  let patients = s.patients
  if (last.kind === 'reading') {
    patients = patients.map((x) => (x.id === last.patientId ? { ...x, readings: x.readings.filter((r) => r.id !== last.readingId) } : x))
  } else if (last.kind === 'admit') {
    patients = patients
      .filter((x) => x.id !== last.patientId)
      .map((x) => (x.id === last.replacedId ? { ...x, status: 'active' as const } : x))
  } else {
    patients = patients.map((x) => (x.id === last.patientId ? { ...x, status: 'active' as const, delivery: undefined } : x))
  }
  // Alerts the undone entry raised are retracted, not deleted: the audit trail keeps them.
  const after = patients.find((x) => x.id === last.patientId)
  const stillTrue = new Set(after && after.status === 'active' ? evaluateAlerts(after).map((a) => a.key) : [])
  const alerts = (s.alerts ?? []).map((a) =>
    a.patientId === last.patientId && !a.ackAt && !a.retractedAt && !stillTrue.has(a.key) ? { ...a, retractedAt: clock.now() } : a,
  )
  patients = patients.map((x) => (x.id === last.patientId ? { ...x, announced: x.announced.filter((k) => stillTrue.has(k) || !alerts.some((a) => a.key === k && a.retractedAt)) } : x))
  ward.set({ ...s, patients, alerts, undo: s.undo.slice(0, -1) })
  return p?.bed ?? null
}

export function markAnnounced(patientId: string, keys: string[]) {
  if (!keys.length) return
  updatePatient(patientId, (p) => ({ ...p, announced: [...new Set([...p.announced, ...keys])] }))
}

export function markReminder(patientId: string, kind: string, at = clock.now()) {
  updatePatient(patientId, (p) => ({ ...p, lastReminder: { ...p.lastReminder, [kind]: at } }))
}

export function clearWard() {
  ward.set(EMPTY)
}

/** Record newly raised alerts as events (the audit trail). */
export function raiseAlerts(p: Patient, alerts: Alert[], at = clock.now()) {
  if (!alerts.length) return
  const events: AlertEvent[] = alerts.map((a) => ({
    id: uid(), patientId: p.id, bed: p.bed, key: a.key, code: a.code, severity: a.severity, message: a.message,
    raisedAt: at, raisedReal: Date.now(), notified: [],
  }))
  ward.set((s) => ({ ...s, alerts: [...(s.alerts ?? []), ...events] }))
}

/** Alerts still waiting for someone to acknowledge them (only for women still in labour). */
export function openAlerts(s = ward.get()): AlertEvent[] {
  const active = new Set(s.patients.filter((p) => p.status === 'active').map((p) => p.id))
  return (s.alerts ?? []).filter((a) => !a.ackAt && !a.retractedAt && active.has(a.patientId))
}

/** Acknowledge every open alert for a bed. Returns how many were closed. */
export function acknowledgeBed(bed: number, at = clock.now()): number {
  const ids = new Set(openAlerts().filter((a) => a.bed === bed).map((a) => a.id))
  if (!ids.size) return 0
  const by = onDuty()
  ward.set((s) => ({ ...s, alerts: s.alerts.map((a) => (ids.has(a.id) ? { ...a, ackAt: at, ackBy: by } : a)) }))
  return ids.size
}

export function patchAlert(id: string, patch: Partial<AlertEvent>) {
  ward.set((s) => ({ ...s, alerts: s.alerts.map((a) => (a.id === id ? { ...a, ...patch } : a)) }))
}
