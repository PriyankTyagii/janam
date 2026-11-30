/**
 * Conversation engine: transcript in, reply out. Pure decision logic over the ward
 * store. No audio here; see engine/voice.ts for that.
 *
 * Never saves silently: every save produces a spoken confirmation. Out-of-range
 * values are asked back and only saved after "haan" or a corrected number.
 */
import { phrase, speechLang } from '../config/languages'
import type { RangedField } from '../config/clinicalRules'
import { newAlerts } from '../lib/alerts'
import { clarificationFor, dueChecks, joinLabels, type Clarification } from '../lib/checks'
import { clock } from '../lib/clock'
import { normalizeNumbers } from '../lib/numbers'
import {
  applySelfCorrections, detectIntent, extractBed, extractDelivery, extractRules, hasAnyReading, stripWakeWord, type Intent,
} from '../lib/parse'
import { findRangeProblem, FIELD_LABEL, inRange, type RangeProblem } from '../lib/ranges'
import { buildReport } from '../lib/report'
import { fmtNum, handoverText, readBed, spokenParts } from '../lib/summary'
import { llmKey } from '../services/keys'
import { settings } from '../store/settings'
import type { ReplyKind } from '../store/ui'
import {
  acknowledgeBed, activeByBed, activePatients, addReading, admit, deliver, latestByBed, markAnnounced, openAlerts, raiseAlerts, undoLast, ward,
} from '../store/ward'
import type { Alert, Extraction, FieldKey, Patient, ReadingFields } from '../types'

export interface Reply {
  say: string
  kind: ReplyKind
  /** Listen again for up to 8 s without needing the wake word. */
  listenAgain?: boolean
  /** Hash route to show. */
  navigate?: string
  /** Patient to open the referral panel for. */
  referralFor?: string
  patientId?: string
  alerts?: Alert[]
  /** Bed whose alerts were just acknowledged (so the doctor can be told). */
  acknowledgedBed?: number
  /** An entry was undone: close any referral it opened. */
  undone?: boolean
  /** What to speak, when it differs from what is shown (e.g. Urdu shown, Hindi spoken). */
  speech?: string
}

type Pending =
  | {
      kind: 'range'
      bed: number
      patientId: string | null // null = admission
      fields: Partial<ReadingFields>
      low: FieldKey[]
      transcript: string
      problem: RangeProblem
      at: number
    }
  | { kind: 'bed'; intent: Intent; ext: Extraction; transcript: string; at: number }
  /** After a save: waiting for the forgotten or overdue observations, or a missing detail. */
  | { kind: 'followup'; bed: number; patientId: string; expect: Clarification | null; sys?: number; at: number }

let pending: Pending | null = null
/** Last time we asked about overdue observations, per patient, so we never nag. */
const dueAskedAt = new Map<string, number>()
const DUE_ASK_GAP = 10 * 60_000
const SKIP = /(?:^|\s)(?:skip|later|baad mein|baad me|abhi nahi|nahi abhi|chhodo|rehne do|बाद में|स्किप|रहने दो)(?=$|[\s,.!?])/i

export type FollowUp = 'full' | 'clarify' | 'none'
const PENDING_TTL = 45_000

export function resetEngine() {
  pending = null
  dueAskedAt.clear()
}

export function pendingQuestion(): string | null {
  return pending ? pending.kind : null
}

const lang = () => settings.get().lang

/** Every phrase used while answering, so the reply can be re-rendered in the speaking language. */
let used: { out: string; key: Parameters<typeof phrase>[1]; vars?: Record<string, string | number> }[] = []
const say = (key: Parameters<typeof phrase>[1], vars?: Record<string, string | number>) => {
  const out = phrase(lang(), key, vars)
  used.push({ out, key, vars })
  return out
}

const READING_KEYS: FieldKey[] = [
  'cervical_dilation_cm', 'fhr_bpm', 'contractions_per_10min', 'contraction_duration_sec',
  'maternal_pulse', 'bp_systolic', 'bp_diastolic', 'temperature_c', 'liquor', 'notes',
]

function fieldsOf(x: Partial<Extraction>): Partial<ReadingFields> {
  const out: Partial<ReadingFields> = {}
  for (const k of READING_KEYS) {
    const v = x[k]
    if (v !== null && v !== undefined) (out as Record<string, unknown>)[k] = v
  }
  return out
}

function firstNumber(text: string): number | null {
  const m = text.match(/\d+(?:\.\d+)?/)
  return m ? Number(m[0]) : null
}

/** Resolve which bed is meant. Returns assumed=true when we picked the only active bed. */
function resolveBed(bed: number | null): { bed: number; assumed: boolean } | null {
  if (bed !== null) return { bed, assumed: false }
  const active = activePatients()
  if (active.length === 1) return { bed: active[0].bed, assumed: true }
  return null
}

function askRange(p: Pending & { kind: 'range' }): Reply {
  pending = p
  const { problem } = p
  const field = FIELD_LABEL[problem.field]
  const text =
    problem.suggestion !== null
      ? say('confirmRange', { b: p.bed, heard: fmtNum(problem.heard), suggest: fmtNum(problem.suggestion) })
      : say('confirmRangeNoSuggest', { b: p.bed, field, heard: fmtNum(problem.heard) })
  return { say: text, kind: 'ask', listenAgain: true }
}

function alertSpeech(p: Patient, alerts: Alert[]): string {
  return alerts.map((a) => say('alert', { b: p.bed, msg: a.message })).join(' ')
}

/** Save a validated reading (or admission), announce alerts. */
function commit(bed: number, patientId: string | null, fields: Partial<ReadingFields>, low: FieldKey[], transcript: string, prefix = '', followUp: FollowUp = 'full'): Reply {
  let patient: Patient
  let confirm: string
  if (patientId === null) {
    patient = admit(bed, fields, transcript)
    const cm = fields.cervical_dilation_cm != null ? `${fmtNum(fields.cervical_dilation_cm)} centimetre, ` : ''
    confirm = say('admitted', { b: bed, cm })
  } else {
    addReading(patientId, fields, low, transcript)
    confirm = say('saved', { b: bed, parts: spokenParts(fields) })
  }
  const fresh = ward.get().patients.find((x) => x.id === (patientId ?? patient!.id))!
  patient = fresh
  const alerts = newAlerts(fresh)
  markAnnounced(fresh.id, alerts.map((a) => a.key))
  raiseAlerts(fresh, alerts)
  const red = alerts.some((a) => a.severity === 'red')
  const ask = red || followUp === 'none' ? null : followUpQuestion(fresh, fields, followUp)
  return {
    say: [prefix, confirm, alertSpeech(fresh, alerts), ask].filter(Boolean).join(' '),
    kind: alerts.length ? 'alert' : ask ? 'ask' : 'ok',
    patientId: fresh.id,
    alerts,
    referralFor: red ? fresh.id : undefined,
    listenAgain: ask ? true : undefined,
  }
}

/** Ask for a missing detail of what was just said, else for overdue observations. Sets `pending`. */
function followUpQuestion(p: Patient, fields: Partial<ReadingFields>, mode: FollowUp): string | null {
  const clar = clarificationFor(fields)
  if (clar) {
    pending = { kind: 'followup', bed: p.bed, patientId: p.id, expect: clar, sys: fields.bp_systolic ?? undefined, at: Date.now() }
    return clar === 'contraction_duration' ? say('askDuration', { b: p.bed }) : say('askDiastolic', { b: p.bed, sys: fields.bp_systolic! })
  }
  if (mode !== 'full') return null
  if (Date.now() - (dueAskedAt.get(p.id) ?? 0) < DUE_ASK_GAP) return null
  const due = dueChecks(p, clock.now(), Object.keys(fields) as FieldKey[])
  if (!due.length) return null
  dueAskedAt.set(p.id, Date.now())
  pending = { kind: 'followup', bed: p.bed, patientId: p.id, expect: null, at: Date.now() }
  return say('followUpDue', { b: p.bed, items: joinLabels(due.slice(0, 4).map((d) => d.label)) })
}

function validateAndCommit(bed: number, patientId: string | null, fields: Partial<ReadingFields>, low: FieldKey[], transcript: string, prefix = '', followUp: FollowUp = 'full'): Reply {
  const problem = findRangeProblem(fields)
  if (problem) {
    const r = askRange({ kind: 'range', bed, patientId, fields, low, transcript, problem, at: Date.now() })
    return prefix ? { ...r, say: `${prefix} ${r.say}` } : r
  }
  return commit(bed, patientId, fields, low, transcript, prefix, followUp)
}

async function extract(normalised: string): Promise<Extraction> {
  const rules = extractRules(normalised)
  if (!llmKey()) return rules
  // Loaded on demand so the SDK is only downloaded when a key is configured.
  const { extractWithLLM } = await import('../services/llm')
  const llm = await extractWithLLM(normalised, activePatients().map((p) => p.bed))
  if (!llm) return rules
  // The bed number is safety-critical: prefer the explicit pattern match, and only
  // accept an LLM bed if that number was actually spoken (never an inference).
  const spoken = llm.bed !== null && new RegExp(`(?:^|\\D)${llm.bed}(?:\\D|$)`).test(normalised)
  return { ...llm, bed: rules.bed ?? (spoken ? llm.bed : null) }
}

export interface HandleOptions {
  /** STT confidence 0..1 when the recogniser gives one. */
  confidence?: number | null
}

export async function handle(raw: string, opts: HandleOptions = {}): Promise<Reply> {
  used = []
  const reply = await answer(raw, opts)
  const spoken = speechLang(lang())
  if (spoken !== lang()) {
    let speech = reply.say
    for (const u of used) speech = speech.replace(u.out, phrase(spoken, u.key, u.vars))
    reply.speech = speech
  }
  return reply
}

async function answer(raw: string, opts: HandleOptions): Promise<Reply> {
  const text = stripWakeWord(raw)
  if (!text) return { say: say('sorry'), kind: 'error', listenAgain: true }
  if (pending && Date.now() - pending.at > PENDING_TTL) pending = null

  const norm = applySelfCorrections(normalizeNumbers(text))
  let intent = detectIntent(norm, pending?.kind === 'range')

  // 0. Answering a follow-up ("BP and temperature also due", "how long do they last?")
  if (pending?.kind === 'followup') {
    const p = pending
    const spokenBed = extractBed(norm)
    if (SKIP.test(norm)) {
      pending = null
      return { say: say('skipped'), kind: 'info' }
    }
    if (spokenBed !== null && spokenBed !== p.bed) {
      pending = null // a command for another bed
    } else if (intent === 'reading' || intent === 'yes' || intent === 'no') {
      // A named measurement ("dhadkan 170", "40 second") wins over a bare number.
      const ext = await extract(norm)
      if (hasAnyReading(ext)) {
        pending = null
        return validateAndCommit(p.bed, p.patientId, fieldsOf(ext), ext.low_confidence_fields, raw, '', 'clarify')
      }
      const n = p.expect ? firstNumber(norm.replace(/(?:bed|बेड)\s*\d+/i, ' ')) : null
      if (n !== null) {
        pending = null
        const f: Partial<ReadingFields> = p.expect === 'contraction_duration' ? { contraction_duration_sec: n } : { bp_systolic: p.sys ?? null, bp_diastolic: n }
        return validateAndCommit(p.bed, p.patientId, f, [], raw, '', 'none')
      }
      pending = null
    } else {
      pending = null
    }
  }

  // 1. Answering "did you say 14 or 140?"
  if (pending?.kind === 'range') {
    const p = pending
    const field = p.problem.field as RangedField
    if (intent === 'yes') {
      if (p.problem.suggestion !== null) {
        pending = null
        return validateAndCommit(p.bed, p.patientId, { ...p.fields, [field]: p.problem.suggestion }, p.low, p.transcript)
      }
      return askRange({ ...p, at: Date.now() })
    }
    if (intent === 'no') {
      pending = null
      const rest = { ...p.fields }
      delete rest[field]
      if (Object.keys(rest).length) return validateAndCommit(p.bed, p.patientId, rest, p.low, p.transcript, say('cancelled'))
      return { say: say('cancelled'), kind: 'info' }
    }
    const n = intent === 'reading' ? firstNumber(norm.replace(/(?:bed|बेड)\s*\d+/i, '')) : null
    if (n !== null) {
      pending = null
      if (!inRange(field, n)) {
        return askRange({ ...p, problem: { field, heard: n, suggestion: null }, at: Date.now() })
      }
      return validateAndCommit(p.bed, p.patientId, { ...p.fields, [field]: n }, p.low, p.transcript)
    }
    pending = null // a new command: drop the question
  }

  // 2. Answering "Which bed?"
  let carried: Extraction | null = null
  if (pending?.kind === 'bed') {
    const p = pending
    const bed = extractBed(norm) ?? (norm.trim().match(/^\d{1,3}$/) ? Number(norm.trim()) : null)
    if (bed !== null) {
      pending = null
      carried = { ...p.ext, bed }
      intent = p.intent
    } else if (intent !== 'reading') {
      pending = null
    }
  }

  switch (intent) {
    case 'ack': {
      // "Bed 2 dekh liya". With no bed: the only bed with an open alert.
      const open = openAlerts()
      const beds = [...new Set(open.map((a) => a.bed))]
      const b = carried?.bed ?? extractBed(norm) ?? (beds.length === 1 ? beds[0] : null)
      if (b === null) return open.length ? askBed('ack', norm) : { say: say('ackNone'), kind: 'info' }
      const n = acknowledgeBed(b)
      return n ? { say: say('ackDone', { b }), kind: 'ok', acknowledgedBed: b } : { say: say('ackNone'), kind: 'info' }
    }

    case 'undo': {
      const bed = undoLast()
      return bed === null ? { say: say('nothingToUndo'), kind: 'info' } : { say: say('undone', { b: bed }), kind: 'ok', undone: true }
    }

    case 'report': {
      const r = buildReport(ward.get(), clock.now())
      const ackTime = r.medianAckMinutes === null ? '' : ` Median time to acknowledge ${Math.max(1, Math.round(r.medianAckMinutes))} minutes.`
      const checks = r.checksDue ? ` ${Math.round((r.checksOnTime / r.checksDue) * 100)} percent of checks on schedule.` : ''
      return {
        say: `Shift report. ${r.women} women, ${r.readings} entries.${checks} ${r.alerts.length} alerts, ${r.openNow} still open.${ackTime}`,
        kind: 'info',
        navigate: '#/report',
      }
    }

    case 'handover': {
      const t = handoverText(ward.get().patients, clock.now())
      return { say: t, kind: 'info', navigate: '#/handover' }
    }

    case 'read': {
      const r = resolveBed(carried?.bed ?? extractBed(norm))
      if (!r) return askBed('read', norm)
      const p = latestByBed(r.bed)
      if (!p) return { say: say('noBed', { b: r.bed }), kind: 'error' }
      return { say: readBed(p, clock.now()), kind: 'info', navigate: `#/bed/${p.id}`, patientId: p.id }
    }

    case 'delivered': {
      const r = resolveBed(carried?.bed ?? extractBed(norm))
      if (!r) return askBed('delivered', norm)
      const p = activeByBed(r.bed)
      if (!p) return { say: say('noBed', { b: r.bed }), kind: 'error' }
      const d = extractDelivery(norm)
      deliver(p.id, { timeLabel: d.timeLabel, sex: d.sex, criedAtBirth: d.cried })
      const baby = [d.sex ? `, baby ${d.sex}` : '', d.cried === true ? ', cried at birth' : d.cried === false ? ', did not cry at birth' : ''].join('')
      return {
        say: (r.assumed ? say('assumeBed', { b: r.bed }) + ' ' : '') + say('delivered', { b: r.bed, time: d.timeLabel ? ` ${d.timeLabel}` : '', baby }),
        kind: 'ok',
        navigate: `#/bed/${p.id}`,
        patientId: p.id,
      }
    }

    case 'new_patient': {
      const ext = carried ?? extractRules(norm)
      if (ext.bed === null) return askBed('new_patient', norm, ext)
      const fields = fieldsOf(ext)
      if (/active labou?r|active phase/i.test(norm) && !fields.notes) fields.notes = 'Active labour on admission'
      return validateAndCommit(ext.bed, null, fields, ext.low_confidence_fields, raw)
    }

    case 'yes':
    case 'no':
    case 'reading': {
      const ext = carried ?? (await extract(norm))
      const fields = fieldsOf(ext)
      const any = hasAnyReading(ext)
      if (!any) return { say: say('sorry'), kind: 'error', listenAgain: true }
      const r = resolveBed(ext.bed)
      if (!r) return askBed('reading', norm, ext)
      const p = activeByBed(r.bed)
      if (!p) return { say: say('noBed', { b: r.bed }), kind: 'error' }
      let low = [...ext.low_confidence_fields]
      if (opts.confidence != null && opts.confidence < 0.6) low = Object.keys(fields) as FieldKey[]
      const prefix = r.assumed ? say('assumeBed', { b: r.bed }) : ''
      return validateAndCommit(r.bed, p.id, fields, low, raw, prefix)
    }
  }
}

function askBed(intent: Intent, norm: string, ext?: Extraction): Reply {
  pending = { kind: 'bed', intent, ext: ext ?? extractRules(norm), transcript: norm, at: Date.now() }
  return { say: say('whichBed'), kind: 'ask', listenAgain: true }
}
