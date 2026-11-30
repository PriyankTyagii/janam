import { beforeEach, describe, expect, it } from 'vitest'
import { LANGUAGES, PHRASES, phrase, phraseReply, speechLang, voiceTag } from '../src/config/languages'
import { handle, resetEngine } from '../src/engine/engine'
import { extractRules } from '../src/lib/parse'
import { normalizeNumbers } from '../src/lib/numbers'
import { updateSettings } from '../src/store/settings'
import { clearWard } from '../src/store/ward'
import type { LangCode } from '../src/types'

const BULBUL = ['hi', 'en', 'bn', 'ta', 'te', 'kn', 'ml', 'mr', 'gu', 'pa', 'od']
const placeholders = (s: string) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort().join(",")

describe('22 scheduled languages plus English', () => {
  it('lists 23 languages with unique codes', () => {
    expect(LANGUAGES).toHaveLength(23)
    expect(new Set(LANGUAGES.map((l) => l.code)).size).toBe(23)
  })

  it('has every phrase, with the same placeholders as English, for each translated language', () => {
    const en = PHRASES.en!
    for (const l of LANGUAGES) {
      const p = PHRASES[l.code]
      if (!p) continue // Manipuri and Santali fall back to English on purpose
      for (const k of Object.keys(en) as (keyof typeof en)[]) {
        expect(p[k], `${l.code}.${k} missing`).toBeTruthy()
        expect(placeholders(p[k]), `${l.code}.${k} placeholders`).toBe(placeholders(en[k]))
      }
    }
  })

  it('falls back to English only for Manipuri and Santali', () => {
    const missing = LANGUAGES.filter((l) => !PHRASES[l.code]).map((l) => l.code).sort()
    expect(missing).toEqual(['mni', 'sat'])
    expect(phrase('mni', 'whichBed')).toBe('Which bed?')
  })

  it('speaks with a real voice for every language', () => {
    for (const l of LANGUAGES) {
      const v = voiceTag(l.code)
      expect(BULBUL.map((c) => `${c}-IN`)).toContain(v)
    }
  })

  it('shows Urdu but speaks the matching Hindi sentence', () => {
    const r = phraseReply('ur', 'ackDone', { b: 2 })
    expect(r.say).toBe('بیڈ 2 کا الرٹ دیکھ لیا۔')
    expect(r.speech).toBe('बेड 2 का अलर्ट देख लिया।')
    expect(speechLang('gu')).toBe('gu')
    expect(phraseReply('gu', 'ackDone', { b: 2 }).speech).toBeUndefined()
  })
})

describe('numbers and beds in the new scripts', () => {
  it.each([
    ['ગુજરાતી digits', 'બેડ ૩ ૬ સેન્ટીમીટર', 'બેડ 3 6 સેન્ટીમીટર'],
    ['Malayalam digits', '൧൪൦', '140'],
    ['Gurmukhi digits', '੧੪੦', '140'],
    ['Odia digits', '୧୪୦', '140'],
    ['Urdu digits', '۱۴۰', '140'],
    ['Ol Chiki digits', '᱑᱔᱐', '140'],
    ['Punjabi words', 'ਇੱਕ ਸੌ ਚਾਲੀ', '140'],
    ['Urdu words', 'ایک سو چالیس', '140'],
    ['Gujarati words', 'એક સો ચાલીસ', '140'],
  ])('%s', (_, input, out) => {
    expect(normalizeNumbers(input)).toBe(out)
  })

  it('finds the bed in Gujarati, Malayalam, Punjabi, Odia and Urdu script', () => {
    expect(extractRules('બેડ 3 dhadkan 140').bed).toBe(3)
    expect(extractRules('ബെഡ് 4 fhr 140').bed).toBe(4)
    expect(extractRules('ਬੈੱਡ 5 fhr 140').bed).toBe(5)
    expect(extractRules('ବେଡ୍ 6 fhr 140').bed).toBe(6)
    expect(extractRules('بیڈ 7 fhr 140').bed).toBe(7)
  })
})

describe('the engine in other languages', () => {
  beforeEach(() => {
    clearWard()
    resetEngine()
  })
  const admit = async (lang: LangCode) => {
    updateSettings({ lang })
    return handle('new patient bed 9 four centimetre')
  }
  it('replies in Gujarati', async () => {
    const r = await admit('gu')
    expect(r.say).toMatch(/^બેડ 9 દાખલ, 4 centimetre, ચાર્ટ શરૂ\./)
    expect(r.speech).toBeUndefined()
  })
  it('shows Urdu and speaks Hindi', async () => {
    const r = await admit('ur')
    expect(r.say).toMatch(/^بیڈ 9 داخل/)
    expect(r.speech).toMatch(/^बेड 9 भर्ती/)
  })
})
