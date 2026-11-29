import { beforeEach, describe, expect, it } from 'vitest'
import { handle, resetEngine } from '../src/engine/engine'
import { updateSettings } from '../src/store/settings'
import { clearWard, ward } from '../src/store/ward'

const bed = (n: number) => ward.get().patients.find((p) => p.bed === n && p.status === 'active')!

beforeEach(() => {
  updateSettings({ lang: 'en', llmKey: '' })
  clearWard()
  resetEngine()
})

describe('follow-up questions', () => {
  it('asks for the baseline observations after admission', async () => {
    const r = await handle('new patient bed 1 active labour four centimetre')
    expect(r.say).toMatch(/Bed 1 admitted/)
    expect(r.say).toMatch(/heart rate.*also due/)
    expect(r.listenAgain).toBe(true)
  })

  it('takes the answer for the same bed without the bed number, then asks for the missing duration', async () => {
    await handle('new patient bed 1 four centimetre')
    const r = await handle('dhadkan 142, das minute mein do contraction, BP 118 by 76')
    expect(bed(1).readings.at(-1)!.fhr_bpm).toBe(142)
    expect(r.say).toMatch(/how long do the contractions last/i)
    const r2 = await handle('chaalis second')
    expect(bed(1).readings.at(-1)!.contraction_duration_sec).toBe(40)
    expect(r2.say).toMatch(/Saved/)
    expect(r2.listenAgain).toBeFalsy()
  })

  it('prefers a named measurement over a bare number while waiting for a duration', async () => {
    await handle('new patient bed 1 four centimetre')
    await handle('skip')
    await handle('bed 1 teen contraction')
    await handle('dhadkan 150')
    expect(bed(1).readings.at(-1)!.fhr_bpm).toBe(150)
    expect(bed(1).readings.at(-1)!.contraction_duration_sec).toBeNull()
  })

  it('lets the nurse skip', async () => {
    await handle('new patient bed 1 four centimetre')
    const r = await handle('baad mein')
    expect(r.say).toMatch(/later/i)
  })

  it('drops the follow-up when the nurse turns to another bed', async () => {
    await handle('new patient bed 1 four centimetre')
    await handle('new patient bed 2 five centimetre')
    expect(bed(2).readings[0].cervical_dilation_cm).toBe(5)
    expect(bed(1).readings).toHaveLength(1)
  })

  it('asks for the diastolic when only systolic is said', async () => {
    await handle('new patient bed 1 four centimetre')
    await handle('skip')
    const r = await handle('bed 1 BP 130')
    expect(r.say).toMatch(/BP 130 by what/)
    await handle('85')
    expect(bed(1).readings.at(-1)!.bp_diastolic).toBe(85)
  })

  it('does not nag: the overdue list is asked once per bed', async () => {
    await handle('new patient bed 1 four centimetre')
    await handle('skip')
    const r = await handle('bed 1 dhadkan 140')
    expect(r.say).not.toMatch(/also due/)
  })
})

describe('alert acknowledgement', () => {
  it('logs alerts and closes them with "dekh liya"', async () => {
    const { openAlerts } = await import('../src/store/ward')
    await handle('new patient bed 2 five centimetre')
    await handle('skip')
    await handle('bed 2 dhadkan 172')
    expect(openAlerts().map((a) => a.code)).toContain('fhr_high')
    const r = await handle('bed 2 dekh liya')
    expect(r.say).toMatch(/Bed 2 alert acknowledged/)
    expect(r.acknowledgedBed).toBe(2)
    expect(openAlerts()).toHaveLength(0)
    expect(ward.get().alerts[0].ackAt).toBeTypeOf('number')
  })

  it('assumes the only bed with an open alert', async () => {
    await handle('new patient bed 1 four centimetre')
    await handle('new patient bed 2 five centimetre')
    await handle('skip')
    await handle('bed 2 meconium liquor')
    const r = await handle('acknowledged')
    expect(r.acknowledgedBed).toBe(2)
  })

  it('says so when there is nothing to acknowledge', async () => {
    const r = await handle('dekh liya')
    expect(r.say).toMatch(/No open alert/)
  })
})

describe('undo and the alert log', () => {
  it('retracts, not deletes, the alert raised by an undone entry', async () => {
    const { openAlerts } = await import('../src/store/ward')
    await handle('new patient bed 3 five centimetre')
    await handle('skip')
    await handle('bed 3 dhadkan 170')
    expect(openAlerts()).toHaveLength(1)
    await handle('galat hai')
    expect(openAlerts()).toHaveLength(0)
    expect(ward.get().alerts[0].retractedAt).toBeTypeOf('number')
    // A genuine repeat after the undo raises (and announces) a fresh alert.
    const r = await handle('bed 3 dhadkan 172')
    expect(r.say).toMatch(/Alert, Bed 3/)
    expect(openAlerts()).toHaveLength(1)
  })
})
