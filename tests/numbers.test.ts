import { describe, expect, it } from 'vitest'
import { normalizeNumbers } from '../src/lib/numbers'

describe('normalizeNumbers', () => {
  it.each([
    ['chhe centimetre', '6 centimetre'],
    ['aaru centimetre', '6 centimetre'],
    ['six centimetre', '6 centimetre'],
    ['dhadkan ek sau chalis', 'dhadkan 140'],
    ['FHR one forty', 'fhr 140'],
    ['FHR one forty five', 'fhr 145'],
    ['heart rate one hundred and forty', 'heart rate 140'],
    ['nooru nalavattu', '140'],
    ['das minute mein teen contraction', '10 minute mein 3 contraction'],
    ['BP one twenty by eighty', 'bp 120 by 80'],
    ['saadhe paanch centimetre', '5.5 centimetre'],
    ['thirty seven point eight', '37.8'],
    ['five and a half cm', '5.5 cm'],
    ['bed teen chhe centimetre', 'bed 3 6 centimetre'],
    ['छह सेंटीमीटर', '6 सेंटीमीटर'],
    ['धड़कन एक सौ चालीस', 'धड़कन 140'],
    ['बेड ३', 'बेड 3'],
    ['ಆರು', '6'],
    ['eksho chollish', '140'],
    ['ekshe chalis', '140'],
    ['digits stay 140 and 6', 'digits stay 140 and 6'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeNumbers(input)).toBe(expected)
  })

  it('handles "one hundred forty"', () => {
    expect(normalizeNumbers('one hundred forty')).toBe('140')
  })
})
