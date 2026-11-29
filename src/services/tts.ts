/**
 * Spoken replies: Sarvam Bulbul TTS when a key is set, else the browser's speechSynthesis.
 * speak() resolves when speech has finished (or a safety timeout passes).
 */
import { bcp47 } from '../config/languages'
import type { LangCode } from '../types'
import { sarvamKey } from './keys'

let current: HTMLAudioElement | null = null
let muted = false

export function setMuted(m: boolean) {
  muted = m
  if (m) stopSpeaking()
}

export function stopSpeaking() {
  current?.pause()
  current = null
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}

function estimateMs(text: string) {
  return Math.min(30_000, 1200 + text.length * 70)
}

async function speakSarvam(text: string, lang: LangCode, key: string): Promise<boolean> {
  try {
    const res = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: { 'api-subscription-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: text.slice(0, 2400),
        target_language_code: bcp47(lang),
        model: 'bulbul:v3',
        speaker: 'priya',
        pace: 1.05,
      }),
    })
    if (!res.ok) throw new Error(`Sarvam TTS ${res.status}`)
    const data = (await res.json()) as { audios?: string[] }
    const b64 = data.audios?.[0]
    if (!b64) throw new Error('Sarvam TTS: no audio')
    const audio = new Audio(`data:audio/wav;base64,${b64}`)
    current = audio
    await new Promise<void>((resolve) => {
      const done = () => resolve()
      audio.onended = done
      audio.onerror = done
      audio.play().catch(done)
      setTimeout(done, estimateMs(text) + 4000)
    })
    return true
  } catch (err) {
    console.warn('[janam] Sarvam TTS failed, using browser voice', err)
    return false
  }
}

function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices()
  return (
    voices.find((v) => v.lang === lang) ??
    voices.find((v) => v.lang.startsWith(lang.slice(0, 2))) ??
    voices.find((v) => v.lang === 'en-IN')
  )
}

function speakBrowser(text: string, lang: LangCode): Promise<void> {
  if (!('speechSynthesis' in window)) return new Promise((r) => setTimeout(r, estimateMs(text) / 2))
  return new Promise((resolve) => {
    const synth = window.speechSynthesis
    synth.cancel()
    const u = new SpeechSynthesisUtterance(text)
    const tag = bcp47(lang)
    u.lang = tag
    const voice = pickVoice(tag)
    if (voice) u.voice = voice
    u.rate = 1
    let settled = false
    const done = () => {
      if (!settled) {
        settled = true
        resolve()
      }
    }
    u.onend = done
    u.onerror = done
    synth.speak(u)
    setTimeout(done, estimateMs(text))
  })
}

export async function speak(text: string, lang: LangCode): Promise<void> {
  if (!text || muted) return
  stopSpeaking()
  const key = sarvamKey()
  if (key && (await speakSarvam(text, lang, key))) return
  await speakBrowser(text, lang)
}

let ctx: AudioContext | null = null
/** Short two-tone beep: "I'm listening". */
export function beep(kind: 'start' | 'alert' = 'start') {
  try {
    ctx ??= new AudioContext()
    const now = ctx.currentTime
    const tones = kind === 'start' ? [880, 1320] : [660, 440, 660]
    tones.forEach((f, i) => {
      const o = ctx!.createOscillator()
      const g = ctx!.createGain()
      o.frequency.value = f
      o.type = 'sine'
      g.gain.setValueAtTime(0.0001, now + i * 0.12)
      g.gain.exponentialRampToValueAtTime(0.25, now + i * 0.12 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.11)
      o.connect(g).connect(ctx!.destination)
      o.start(now + i * 0.12)
      o.stop(now + i * 0.12 + 0.12)
    })
  } catch {
    /* audio not available */
  }
}

// Some browsers load voices lazily.
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.getVoices()
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices()
}
