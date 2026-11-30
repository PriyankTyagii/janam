/**
 * Spoken replies: Sarvam Bulbul TTS when a key is set, else the browser's speechSynthesis.
 * speak() resolves when speech has finished (or a safety timeout passes).
 */
import { speechLang, voiceTag } from '../config/languages'
import type { LangCode } from '../types'
import { clipKey, type Voice } from '../lib/hash'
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
        target_language_code: voiceTag(lang),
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
    const tag = voiceTag(lang)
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

/*
 * Pre-recorded clips (public/demo-audio), made once with Sarvam Bulbul by
 * scripts/make-demo-audio.mjs. They give the demo a natural voice with no API key.
 */
let manifest: Record<string, string> | null = null
let manifestLoad: Promise<void> | null = null

function loadManifest(): Promise<void> {
  manifestLoad ??= fetch('./demo-audio/manifest.json')
    .then((r) => (r.ok ? r.json() : {}))
    .then((m) => void (manifest = m as Record<string, string>))
    .catch(() => void (manifest = {}))
  return manifestLoad
}

/** For the clip generator: every line spoken, by whom, in which language. */
const collect = typeof location !== 'undefined' && new URLSearchParams(location.search).has('collect')
function record(voice: Voice, lang: string, text: string) {
  if (!collect) return
  const w = window as unknown as { __janamSpoken?: { voice: Voice; lang: string; text: string }[] }
  ;(w.__janamSpoken ??= []).push({ voice, lang, text })
}

function playUrl(url: string, text: string): Promise<boolean> {
  const audio = new Audio(url)
  current = audio
  return new Promise((resolve) => {
    let settled = false
    const done = (ok: boolean) => {
      if (!settled) {
        settled = true
        resolve(ok)
      }
    }
    audio.onended = () => done(true)
    audio.onerror = () => done(false)
    audio.play().catch(() => done(false))
    setTimeout(() => done(true), estimateMs(text) + 6000)
  })
}

async function playClip(voice: Voice, lang: string, text: string): Promise<boolean> {
  await loadManifest()
  const file = manifest?.[clipKey(voice, lang, text)]
  return file ? playUrl(`./demo-audio/${file}`, text) : false
}

/** The nurse's line in the demo, in a second human voice (silent if there is no clip). */
export async function speakNurse(text: string): Promise<void> {
  record('nurse', 'hi', text)
  if (!text || muted) return
  stopSpeaking()
  await playClip('nurse', 'hi', text)
}

export async function speak(text: string, lang: LangCode): Promise<void> {
  // Clips are keyed by the language actually spoken (Urdu replies are spoken in Hindi).
  const spoken = speechLang(lang)
  record('janam', spoken, text)
  if (!text || muted) return
  stopSpeaking()
  if (await playClip('janam', spoken, text)) return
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
