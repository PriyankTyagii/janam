/**
 * Speech-to-text.
 * - Sarvam saaras:v3 (auto language detection, code-mixed output) when a key is set.
 * - Browser Web Speech API otherwise.
 */
import { bcp47 } from '../config/languages'
import type { LangCode } from '../types'
import { sarvamKey } from './keys'

export interface Transcript {
  text: string
  confidence: number | null
  language?: string
}

export function sarvamAvailable(): boolean {
  return Boolean(sarvamKey())
}

export async function transcribeSarvam(wav: Blob): Promise<Transcript | null> {
  const key = sarvamKey()
  if (!key) return null
  const form = new FormData()
  form.append('file', wav, 'clip.wav')
  form.append('model', 'saaras:v3')
  form.append('mode', 'codemix')
  form.append('language_code', 'unknown')
  const res = await fetch('https://api.sarvam.ai/speech-to-text', {
    method: 'POST',
    headers: { 'api-subscription-key': key },
    body: form,
  })
  if (!res.ok) throw new Error(`Sarvam STT ${res.status}: ${await res.text().catch(() => '')}`)
  const data = (await res.json()) as { transcript?: string; language_code?: string }
  return { text: (data.transcript ?? '').trim(), confidence: null, language: data.language_code }
}

interface RecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
}

export function createRecognition(): RecognitionLike | null {
  const w = window as unknown as { SpeechRecognition?: new () => RecognitionLike; webkitSpeechRecognition?: new () => RecognitionLike }
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition
  return Ctor ? new Ctor() : null
}

export function webSpeechSupported(): boolean {
  return createRecognition() !== null
}

/** Listen for one utterance with the browser recogniser. */
export function webSpeechOnce(lang: LangCode, timeoutMs = 8000, onInterim?: (t: string) => void): Promise<Transcript | null> {
  const rec = createRecognition()
  if (!rec) return Promise.resolve(null)
  return new Promise((resolve) => {
    let best: Transcript | null = null
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        rec.abort()
      } catch {
        /* already stopped */
      }
      resolve(best)
    }
    rec.lang = bcp47(lang)
    rec.continuous = false
    rec.interimResults = true
    rec.maxAlternatives = 1
    rec.onresult = (e) => {
      let text = ''
      let conf: number | null = null
      let final = false
      for (let i = 0; i < e.results.length; i++) {
        text += e.results[i][0].transcript
        if (e.results[i].isFinal) {
          final = true
          conf = e.results[i][0].confidence || null
        }
      }
      onInterim?.(text)
      best = { text: text.trim(), confidence: conf }
      if (final) finish()
    }
    rec.onerror = () => finish()
    rec.onend = () => finish()
    const timer = setTimeout(finish, timeoutMs)
    try {
      rec.start()
    } catch {
      finish()
    }
  })
}

