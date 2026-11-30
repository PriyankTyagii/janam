/**
 * Voice controller: wake word -> beep -> capture -> STT -> engine -> spoken reply.
 */
import { phraseReply } from '../config/languages'
import { CLINICAL_RULES as R } from '../config/clinicalRules'
import { clock } from '../lib/clock'
import { dueFlags } from '../lib/partograph'
import { recordUtterance } from '../services/recorder'
import { sarvamAvailable, transcribeSarvam, webSpeechOnce, webSpeechSupported } from '../services/stt'
import { notifyAcknowledged, notifyAlert, notifyConfigured } from '../services/notify'
import { beep, speak, stopSpeaking } from '../services/tts'
import { wake } from '../services/wake'
import { settings } from '../store/settings'
import { patchUI, ui } from '../store/ui'
import { activePatients, markReminder, openAlerts, patchAlert, ward } from '../store/ward'
import { handle, type Reply } from './engine'

let busy = false
let abort: AbortController | null = null

function idlePhase() {
  return wake.running ? 'wake' : 'idle'
}

export function navigate(hash: string) {
  if (location.hash !== hash) location.hash = hash
}

/** Show + speak a reply. Pauses the wake word while speaking so we never hear ourselves. */
export async function respond(reply: Reply) {
  patchUI({
    reply: reply.say,
    replyKind: reply.kind,
    phase: 'speaking',
    lastUpdated: reply.patientId ?? ui.get().lastUpdated,
    ...(reply.referralFor ? { referralFor: reply.referralFor } : reply.undone ? { referralFor: null } : {}),
    ...(reply.navigate === '#/handover' ? { handover: reply.say } : {}),
  })
  if (reply.navigate) navigate(reply.navigate)
  if (reply.acknowledgedBed != null && notifyConfigured()) void notifyAcknowledged(reply.acknowledgedBed, clock.isVirtual)
  if (reply.kind === 'alert') beep('alert')
  const wasRunning = wake.running
  wake.pause()
  await speak(reply.speech ?? reply.say, settings.get().lang)
  if (wasRunning) wake.resume()
  patchUI({ phase: idlePhase() })
}

/** Run one transcript through the engine and answer. */
export async function processTranscript(text: string, confidence: number | null = null, depth = 0): Promise<void> {
  patchUI({ heard: text, phase: 'processing' })
  const reply = await handle(text, { confidence })
  await respond(reply)
  if (reply.listenAgain && depth < 2 && !ui.get().demo.running) {
    await captureCommand(8000, depth + 1)
  }
}

/** Listen for one command (after the wake word or a mic-button press). */
export async function captureCommand(waitMs = 8000, depth = 0): Promise<void> {
  if (busy) return
  busy = true
  const wasRunning = wake.running
  wake.pause()
  stopSpeaking()
  beep('start')
  patchUI({ phase: 'listening', heard: '', micError: null })
  abort = new AbortController()
  let text = ''
  let confidence: number | null = null
  try {
    if (sarvamAvailable()) {
      const clip = await recordUtterance({ waitMs, signal: abort.signal })
      if (!clip.ok) {
        if (clip.reason === 'denied') patchUI({ micError: 'Microphone blocked. Allow it in the browser address bar.' })
        if (clip.reason === 'unsupported') patchUI({ micError: 'This browser cannot record audio.' })
        // Silence or a sub-0.5 s clip: ignore quietly.
      } else {
        patchUI({ phase: 'processing' })
        try {
          const t = await transcribeSarvam(clip.wav)
          text = t?.text ?? ''
        } catch (err) {
          console.warn('[janam] Sarvam STT failed', err)
          patchUI({ micError: 'Speech service unreachable. Using browser speech next time.' })
        }
      }
    } else if (webSpeechSupported()) {
      const t = await webSpeechOnce(settings.get().lang, waitMs, (interim) => patchUI({ heard: interim }))
      text = t?.text ?? ''
      confidence = t?.confidence ?? null
    } else {
      patchUI({ micError: 'Voice input needs Chrome or Edge, or a Sarvam key in Settings.' })
    }
  } finally {
    busy = false
    abort = null
  }
  if (text) {
    await processTranscript(text, confidence, depth)
  } else {
    patchUI({ phase: wasRunning ? 'wake' : 'idle' })
  }
  if (wasRunning) wake.resume()
  patchUI({ phase: idlePhase() })
}

export function cancelListening() {
  abort?.abort()
}

/** Start or restart the wake-word listener according to settings. */
export function syncWakeWord() {
  const s = settings.get()
  if (!s.wakeWord || !webSpeechSupported() || ui.get().demo.running) {
    wake.stop()
    patchUI({ phase: ui.get().phase === 'wake' ? 'idle' : ui.get().phase })
    return
  }
  wake.start(
    s.lang,
    (remainder, conf) => {
      if (remainder) void processTranscript(remainder, conf)
      else void captureCommand()
    },
    { eager: sarvamAvailable() },
  )
  if (ui.get().phase === 'idle') patchUI({ phase: 'wake' })
}

/** Spoken reminders when FHR or dilation checks are overdue. Real-time mode only. */
export function startReminders(): () => void {
  const tick = async () => {
    if (ui.get().demo.running || clock.isVirtual) return
    if (ui.get().phase === 'speaking' || ui.get().phase === 'listening') return
    const now = clock.now()
    const gap = R.reminderRepeatMinutes * 60_000
    for (const p of activePatients()) {
      const due = dueFlags(p, now)
      const lang = settings.get().lang
      if (due.fhrDue && now - (p.lastReminder.fhr ?? 0) > gap) {
        markReminder(p.id, 'fhr', now)
        await respond({ ...phraseReply(lang, 'reminderFhr', { b: p.bed }), kind: 'info' })
      }
      if (due.dilationDue && now - (p.lastReminder.dil ?? 0) > gap) {
        markReminder(p.id, 'dil', now)
        await respond({ ...phraseReply(lang, 'reminderDil', { b: p.bed }), kind: 'info' })
      }
    }
  }
  const id = setInterval(tick, 30_000)
  return () => clearInterval(id)
}

/**
 * Alert lifecycle, in real time:
 * - every new alert is pushed to the on-call doctor straight away (if set up);
 * - an unacknowledged red alert is repeated aloud every few minutes;
 * - still unacknowledged after the escalation time: the doctor is notified again.
 */
export function startAlertWatcher(): () => void {
  let busy = false
  const run = async () => {
    if (busy) return
    busy = true
    try {
      const now = Date.now()
      const demo = clock.isVirtual
      for (const a of openAlerts()) {
        if (notifyConfigured() && a.notified.length === 0) {
          patchAlert(a.id, { notified: [now] }) // mark first so we never double-send
          void notifyAlert(a, 'new', demo)
          continue
        }
        if (demo || a.severity !== 'red') continue
        const openMin = (now - a.raisedReal) / 60_000
        const sinceRepeat = (now - (a.lastRepeatReal ?? a.raisedReal)) / 60_000
        if (notifyConfigured() && a.notified.length === 1 && openMin >= R.escalateAfterMinutes) {
          patchAlert(a.id, { notified: [...a.notified, now] })
          void notifyAlert(a, 'unacknowledged')
        }
        if (sinceRepeat >= R.alertRepeatMinutes && ui.get().phase !== 'speaking' && ui.get().phase !== 'listening') {
          patchAlert(a.id, { lastRepeatReal: now })
          await respond({ ...phraseReply(settings.get().lang, 'unacked', { b: a.bed, msg: a.message }), kind: 'alert' })
        }
      }
    } finally {
      busy = false
    }
  }
  const unsub = ward.subscribe(() => void run())
  const id = setInterval(() => void run(), 15_000)
  return () => {
    unsub()
    clearInterval(id)
  }
}
