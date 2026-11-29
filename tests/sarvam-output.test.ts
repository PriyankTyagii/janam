import { describe, expect, it } from 'vitest'
import { extractRules } from '../src/lib/parse'

// Real saaras:v3 (codemix, auto language) transcript of a Bulbul hi-IN clip.
const SARVAM = 'बेड तीन छः सेंटीमीटर धड़कन एक सौ चालीस सेव हो गया।'

describe('Sarvam Devanagari output', () => {
  it.each([
    ['as returned', SARVAM],
    ['NFC', SARVAM.normalize('NFC')],
    ['NFD', SARVAM.normalize('NFD')],
    ['precomposed ड़ (U+095C)', SARVAM.replace(/ड़/g, 'ड़')],
  ])('parses bed, dilation and FHR (%s)', (_, text) => {
    const x = extractRules(text)
    expect(x.bed).toBe(3)
    expect(x.cervical_dilation_cm).toBe(6)
    expect(x.fhr_bpm).toBe(140)
  })
})
