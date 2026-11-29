/**
 * Ward-wide sync between phones, through the same ntfy server as doctor alerts.
 * Every phone on the same ward code publishes a small snapshot of each bed it changes;
 * the Station board subscribes and merges them. Bed number and readings only, no names.
 */
import { patientStatus } from '../lib/alerts'
import { dueChecks } from '../lib/checks'
import { clock } from '../lib/clock'
import { evaluateAlerts } from '../lib/alerts'
import { latestValues, lastCheck } from '../lib/partograph'
import { settings } from '../store/settings'
import { openAlerts, ward } from '../store/ward'
import type { Patient } from '../types'

export interface BedSnapshot {
  v: 1
  bed: number
  pid: string
  status: 'green' | 'amber' | 'red' | 'closed'
  dil: number | null
  fhr: number | null
  bp: string | null
  alerts: string[]
  open: number
  due: string[]
  last: number
  by: string | null
  delivered: boolean
  sentAt: number
}

const wardTopic = () => `${settings.get().notifyTopic}-ward`
const server = () => settings.get().notifyServer.replace(/\/$/, '')

export function syncConfigured(): boolean {
  return Boolean(settings.get().notifyTopic)
}

export function snapshot(p: Patient): BedSnapshot {
  const v = latestValues(p)
  const now = clock.now()
  return {
    v: 1,
    bed: p.bed,
    pid: p.id,
    status: patientStatus(p),
    dil: v.cervical_dilation_cm,
    fhr: v.fhr_bpm,
    bp: v.bp_systolic != null ? `${v.bp_systolic}/${v.bp_diastolic ?? '?'}` : null,
    alerts: evaluateAlerts(p).map((a) => a.message),
    open: openAlerts().filter((a) => a.patientId === p.id).length,
    due: dueChecks(p, now).map((d) => d.label),
    last: lastCheck(p),
    by: settings.get().nurseName.trim() || null,
    delivered: p.status === 'delivered',
    sentAt: Date.now(),
  }
}

async function publish(s: BedSnapshot) {
  try {
    await fetch(server() + '/', { method: 'POST', body: JSON.stringify({ topic: wardTopic(), message: JSON.stringify(s), priority: 1 }) })
  } catch (err) {
    console.warn('[janam] ward sync failed', err)
  }
}

function signature(p: Patient): string {
  const open = openAlerts().filter((a) => a.patientId === p.id).length
  return `${p.status}|${p.readings.length}|${p.readings.at(-1)?.id ?? ''}|${open}`
}

/** Publish a snapshot whenever a bed changes. A bulk load (e.g. the test ward) is not broadcast. */
export function startSync(): () => void {
  const seen = new Map<string, string>()
  const scan = (publishChanges: boolean) => {
    const changed: Patient[] = []
    for (const p of ward.get().patients) {
      if (p.status === 'closed') continue
      const sig = signature(p)
      if (seen.get(p.id) !== sig) {
        seen.set(p.id, sig)
        changed.push(p)
      }
    }
    if (publishChanges && syncConfigured() && changed.length && changed.length <= 10) {
      for (const p of changed) void publish(snapshot(p))
    }
  }
  scan(false)
  return ward.subscribe(() => scan(true))
}

/** Live feed of every phone's bed snapshots (last 12 hours, then streaming). */
export function subscribeWard(onSnapshot: (s: BedSnapshot) => void, onState: (live: boolean) => void): () => void {
  if (!syncConfigured()) return () => {}
  const es = new EventSource(`${server()}/${wardTopic()}/sse?since=12h`)
  es.onopen = () => onState(true)
  es.onerror = () => onState(false)
  es.onmessage = (e) => {
    try {
      const msg = JSON.parse(e.data) as { event?: string; message?: string }
      if (msg.event && msg.event !== 'message') return
      const s = JSON.parse(msg.message ?? '') as BedSnapshot
      if (s.v === 1) onSnapshot(s)
    } catch {
      /* not a snapshot */
    }
  }
  return () => es.close()
}
