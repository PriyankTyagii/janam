/**
 * Wake word "Janam" using the browser's continuous recogniser (on-device in Chrome
 * where available). When the nurse says the whole command in one breath
 * ("Janam, bed 2, 6 centimetre"), the remainder is handed over directly.
 */
import { bcp47 } from '../config/languages'
import { hasWakeWord, stripWakeWord } from '../lib/parse'
import type { LangCode } from '../types'
import { createRecognition } from './stt'

type OnWake = (remainder: string, confidence: number | null) => void

let rec: ReturnType<typeof createRecognition> = null
let enabled = false
let paused = false
let handler: OnWake | null = null
let lang: LangCode = 'hi'
/** When true, fire on the interim result (Sarvam records the command itself). */
let eager = false

function boot() {
  if (!enabled || paused) return
  rec = createRecognition()
  if (!rec) return
  rec.lang = bcp47(lang)
  rec.continuous = true
  rec.interimResults = true
  rec.maxAlternatives = 1
  let fired = false
  rec.onresult = (e) => {
    if (fired) return
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i]
      const text = r[0].transcript
      if (!hasWakeWord(text)) continue
      if (eager || r.isFinal) {
        fired = true
        const rest = eager ? '' : afterWake(text)
        stopRec()
        handler?.(rest, r[0].confidence || null)
        return
      }
    }
  }
  rec.onerror = () => {}
  rec.onend = () => {
    rec = null
    if (enabled && !paused) setTimeout(boot, 250)
  }
  try {
    rec.start()
  } catch {
    rec = null
  }
}

function afterWake(text: string): string {
  const idx = text.search(/janam|jaanam|janum|jaanum|janaam|जनम|जानम|जन्म|ಜನಮ್|ஜனம்|జనం|জনম/i)
  return stripWakeWord(idx >= 0 ? text.slice(idx) : text)
}

function stopRec() {
  const r = rec
  rec = null
  if (r) {
    r.onend = null
    try {
      r.abort()
    } catch {
      /* ignore */
    }
  }
}

export const wake = {
  start(l: LangCode, onWake: OnWake, opts: { eager: boolean }) {
    lang = l
    handler = onWake
    eager = opts.eager
    enabled = true
    paused = false
    stopRec()
    boot()
  },
  stop() {
    enabled = false
    stopRec()
  },
  pause() {
    paused = true
    stopRec()
  },
  resume() {
    if (!enabled) return
    paused = false
    if (!rec) boot()
  },
  get running() {
    return enabled && !paused
  },
}
