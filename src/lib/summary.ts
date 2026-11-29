/** Human-readable text built from chart data: confirmations, bed read-outs, handover, referral. */
import type { Patient, ReadingFields } from '../types'
import { evaluateAlerts } from './alerts'
import { activeStart, hoursSince, latestValues, latestWith, lineStatus } from './partograph'

export function fmtNum(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}

/** "6 centimetre, FHR 140, 3 contractions in 10 minutes, BP 120 by 80" */
export function spokenParts(f: Partial<ReadingFields>): string {
  const parts: string[] = []
  if (f.cervical_dilation_cm != null) parts.push(`${fmtNum(f.cervical_dilation_cm)} centimetre`)
  if (f.fhr_bpm != null) parts.push(`FHR ${f.fhr_bpm}`)
  if (f.contractions_per_10min != null) {
    parts.push(`${f.contractions_per_10min} contractions in 10 minutes${f.contraction_duration_sec != null ? `, ${f.contraction_duration_sec} seconds` : ''}`)
  } else if (f.contraction_duration_sec != null) parts.push(`contractions ${f.contraction_duration_sec} seconds`)
  if (f.bp_systolic != null || f.bp_diastolic != null) parts.push(`BP ${f.bp_systolic ?? '?'} by ${f.bp_diastolic ?? '?'}`)
  if (f.maternal_pulse != null) parts.push(`pulse ${f.maternal_pulse}`)
  if (f.temperature_c != null) parts.push(`temperature ${fmtNum(f.temperature_c)}`)
  if (f.liquor) parts.push(`liquor ${f.liquor}`)
  if (f.notes) parts.push('note added')
  return parts.join(', ')
}

function clockLabel(t: number): string {
  return new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
}

function progressPhrase(p: Patient): string {
  switch (lineStatus(p)) {
    case 'action':
      return 'crossed the action line'
    case 'alert':
      return 'right of the alert line'
    case 'normal':
      return 'progress normal'
    case 'complete':
      return 'fully dilated'
    default:
      return 'not yet in active phase'
  }
}

function trendPhrase(p: Patient): string | null {
  const dils = p.readings.filter((r) => r.cervical_dilation_cm != null)
  if (dils.length < 2) return null
  const a = dils[dils.length - 2]
  const b = dils[dils.length - 1]
  const dh = hoursSince(a.time, b.time)
  const dd = b.cervical_dilation_cm! - a.cervical_dilation_cm!
  const hrs = dh < 1 ? `${Math.round(dh * 60)} minutes` : `${fmtNum(Math.round(dh * 10) / 10)} hours`
  if (dd <= 0) return `no change in ${hrs}`
  return `up ${fmtNum(dd)} centimetre in ${hrs}`
}

/** One bed, spoken: latest values and trend. */
export function readBed(p: Patient, now: number): string {
  const v = latestValues(p)
  const start = activeStart(p)
  const bits: string[] = [`Bed ${p.bed}`]
  if (p.status === 'delivered') {
    const d = p.delivery
    return `Bed ${p.bed} delivered${d?.timeLabel ? ` at ${d.timeLabel}` : ''}${d?.sex ? `, baby ${d.sex}` : ''}.`
  }
  if (v.cervical_dilation_cm != null) bits.push(`${fmtNum(v.cervical_dilation_cm)} centimetre`)
  if (start) bits.push(`${fmtNum(Math.round(hoursSince(start.t0, now) * 10) / 10)} hours in active labour`)
  const vit = spokenParts({
    fhr_bpm: v.fhr_bpm,
    contractions_per_10min: v.contractions_per_10min,
    bp_systolic: v.bp_systolic,
    bp_diastolic: v.bp_diastolic,
  })
  if (vit) bits.push(vit)
  bits.push(progressPhrase(p))
  const trend = trendPhrase(p)
  if (trend) bits.push(trend)
  const alerts = evaluateAlerts(p).filter((a) => a.code !== 'action_line' && a.code !== 'alert_line')
  if (alerts.length) bits.push(`alerts: ${alerts.map((a) => a.message).join(', ')}`)
  return bits.join(', ') + '.'
}

/** ~20 second spoken handover of all beds. */
export function handoverText(patients: Patient[], now: number): string {
  const active = patients.filter((p) => p.status === 'active').sort((a, b) => a.bed - b.bed)
  const delivered = patients.filter((p) => p.status === 'delivered')
  if (!active.length && !delivered.length) return 'No women on the chart.'
  const lines: string[] = [`Handover. ${active.length} ${active.length === 1 ? 'woman' : 'women'} in labour.`]
  const red = active.filter((p) => evaluateAlerts(p).some((a) => a.severity === 'red'))
  for (const p of [...red, ...active.filter((x) => !red.includes(x))]) {
    const v = latestValues(p)
    const alerts = evaluateAlerts(p)
    const bits = [`Bed ${p.bed}`]
    if (v.cervical_dilation_cm != null) bits.push(`${fmtNum(v.cervical_dilation_cm)} centimetre`)
    if (v.fhr_bpm != null) bits.push(`FHR ${v.fhr_bpm}`)
    const ago = Math.round((now - (latestWith(p, 'cervical_dilation_cm')?.time ?? p.admittedAt)) / 60_000)
    bits.push(`last exam ${ago < 60 ? `${ago} minutes` : `${fmtNum(Math.round(ago / 6) / 10)} hours`} ago`)
    bits.push(alerts.length ? alerts.map((a) => a.message).join(', ') : 'no alerts')
    lines.push(bits.join(', ') + '.')
  }
  if (delivered.length) lines.push(`${delivered.length} delivered: ${delivered.map((p) => `Bed ${p.bed}`).join(', ')}.`)
  return lines.join(' ')
}

/** One-paragraph English referral summary, ready for WhatsApp. */
export function referralText(p: Patient, now: number): string {
  const v = latestValues(p)
  const start = activeStart(p)
  const alerts = evaluateAlerts(p)
  const first = p.readings[0]
  const parts: string[] = []
  parts.push(`Referral request: woman in labour, Bed ${p.bed}.`)
  parts.push(
    `Admitted ${clockLabel(p.admittedAt)}${first?.cervical_dilation_cm != null ? ` at ${fmtNum(first.cervical_dilation_cm)} cm` : ''}.`,
  )
  if (v.cervical_dilation_cm != null) {
    parts.push(
      `Now ${fmtNum(v.cervical_dilation_cm)} cm at ${clockLabel(v.times.cervical_dilation_cm!)}${start ? `, ${fmtNum(Math.round(hoursSince(start.t0, now) * 10) / 10)} h since active phase` : ''}.`,
    )
  }
  if (alerts.length) parts.push(`Concerns: ${alerts.map((a) => a.message).join('; ')}.`)
  const vit: string[] = []
  if (v.fhr_bpm != null) vit.push(`FHR ${v.fhr_bpm} bpm`)
  if (v.contractions_per_10min != null) vit.push(`contractions ${v.contractions_per_10min}/10 min${v.contraction_duration_sec != null ? ` lasting ${v.contraction_duration_sec} s` : ''}`)
  if (v.bp_systolic != null) vit.push(`BP ${v.bp_systolic}/${v.bp_diastolic ?? '?'}`)
  if (v.maternal_pulse != null) vit.push(`pulse ${v.maternal_pulse}`)
  if (v.temperature_c != null) vit.push(`temp ${fmtNum(v.temperature_c)} °C`)
  if (v.liquor) vit.push(`liquor ${v.liquor}`)
  if (vit.length) parts.push(`Latest: ${vit.join(', ')}.`)
  parts.push('Please advise or accept referral. Sent from Janam partograph (documentation aid; clinical decisions remain with the care provider).')
  return parts.join(' ')
}

export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}
