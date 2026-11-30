import { describe, expect, it } from 'vitest'
import { extractBed, extractRules } from '../src/lib/parse'
import { normalizeNumbers } from '../src/lib/numbers'

// Regressions found by break-testing the parser for a 200-bed hospital.
describe('hospital-scale parsing', () => {
  it('reads 3-digit beds and never merges a digit with a spoken number', () => {
    const x = extractRules('bed 150 six centimetre')
    expect(x.bed).toBe(150)
    expect(x.cervical_dilation_cm).toBe(6)
    expect(normalizeNumbers('bed 150 six')).toBe('bed 150 6')
  })
  it('reads 3-digit beds spoken as words', () => {
    expect(extractRules('bed ek sau paanch dhadkan 140').bed).toBe(105)
  })
  it('rejoins "1 40" after a vital sign word', () => {
    expect(extractRules('bed 4 FHR 1 40').fhr_bpm).toBe(140)
    expect(extractRules('bed 4 BP 1 20 by 80').bp_systolic).toBe(120)
  })
  it('does not rejoin numbers that are not after a vital sign', () => {
    expect(extractRules('bed 1 40 cm').bed).toBe(1)
  })
  it('understands ordinal beds', () => {
    expect(extractBed('third bed dhadkan 140')).toBe(3)
    expect(extractBed('teesra bed')).toBe(3)
  })
})

describe('BP without the second number', () => {
  it('reads a lone BP as systolic so the engine can ask for the diastolic', () => {
    const x = extractRules('bed 1 BP 130')
    expect(x.bp_systolic).toBe(130)
    expect(x.bp_diastolic).toBeNull()
    expect(extractRules('bed 1 BP 130 by 85').bp_diastolic).toBe(85)
  })
})
