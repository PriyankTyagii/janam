import { describe, expect, it } from 'vitest'
import { applySelfCorrections, detectIntent, extractDelivery, extractRules, stripWakeWord } from '../src/lib/parse'

describe('extractRules', () => {
  it('reads the headline Hinglish example', () => {
    const x = extractRules('Bed 3, chhe centimetre, dhadkan 140, das minute mein teen contraction, BP 120 by 80')
    expect(x.bed).toBe(3)
    expect(x.cervical_dilation_cm).toBe(6)
    expect(x.fhr_bpm).toBe(140)
    expect(x.contractions_per_10min).toBe(3)
    expect(x.bp_systolic).toBe(120)
    expect(x.bp_diastolic).toBe(80)
    expect(x.maternal_pulse).toBeNull()
    expect(x.temperature_c).toBeNull()
  })

  it('keeps the last value after a self-correction', () => {
    const x = extractRules('bed 2 dhadkan 140, nahi, 145')
    expect(x.fhr_bpm).toBe(145)
  })

  it('reads pulse, temperature, duration and liquor', () => {
    const x = extractRules('Bed 1 pulse 92, temperature 37.8, contractions 4 in 10 minutes lasting 40 seconds, meconium liquor')
    expect(x.maternal_pulse).toBe(92)
    expect(x.temperature_c).toBe(37.8)
    expect(x.contractions_per_10min).toBe(4)
    expect(x.contraction_duration_sec).toBe(40)
    expect(x.liquor).toBe('meconium')
  })

  it('converts Fahrenheit and flags it as low confidence', () => {
    const x = extractRules('bed 1 temp 100.4')
    expect(x.temperature_c).toBe(38)
    expect(x.low_confidence_fields).toContain('temperature_c')
  })

  it('reads Kannada number words', () => {
    const x = extractRules('bed eradu aaru centimetre fhr nooru nalavattu')
    expect(x.bed).toBe(2)
    expect(x.cervical_dilation_cm).toBe(6)
    expect(x.fhr_bpm).toBe(140)
  })

  it('reads Devanagari', () => {
    const x = extractRules('बेड 2, छह सेंटीमीटर, धड़कन 138')
    expect(x.bed).toBe(2)
    expect(x.cervical_dilation_cm).toBe(6)
    expect(x.fhr_bpm).toBe(138)
  })

  it('returns no bed when none is said', () => {
    expect(extractRules('dhadkan 150').bed).toBeNull()
  })
})

describe('applySelfCorrections', () => {
  it('replaces the corrected number', () => {
    expect(applySelfCorrections('fhr 140 no 145')).toBe('fhr 145')
    expect(applySelfCorrections('fhr 140, sorry, 150')).toBe('fhr 150')
  })
})

describe('detectIntent', () => {
  it.each([
    ['new patient bed 3 active labour four centimetre', 'new_patient'],
    ['undo', 'undo'],
    ['galat hai', 'undo'],
    ['handover', 'handover'],
    ['read bed 2', 'read'],
    ['bed 1 delivered 3:40 baby girl cried at birth', 'delivered'],
    ['bed 3 6 cm', 'reading'],
  ])('%s -> %s', (text, intent) => {
    expect(detectIntent(text)).toBe(intent)
  })

  it('understands yes and no while waiting for a confirmation', () => {
    expect(detectIntent('haan', true)).toBe('yes')
    expect(detectIntent('nahi', true)).toBe('no')
    expect(detectIntent('140', true)).toBe('reading')
  })
})

describe('wake word and delivery', () => {
  it('strips the wake word', () => {
    expect(stripWakeWord('Janam, bed 2 read')).toBe('bed 2 read')
  })
  it('parses a delivery', () => {
    expect(extractDelivery('Bed 1 delivered, 3:40, baby girl, cried at birth')).toEqual({ timeLabel: '3:40', sex: 'girl', cried: true })
    expect(extractDelivery('bed 1 delivered teen chalis baby boy').timeLabel).toBe('3:40')
  })
})
