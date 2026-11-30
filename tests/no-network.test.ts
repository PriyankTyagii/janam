import { describe, expect, it } from 'vitest'
import { llmKey, sarvamKey } from '../src/services/keys'

describe('test environment', () => {
  it('has no API keys, so unit tests never spend credits', () => {
    expect(llmKey()).toBe('')
    expect(sarvamKey()).toBe('')
  })
})
