/**
 * Alert rules in plain code (never AI). Thresholds live in config/clinicalRules.ts.
 */
import { CLINICAL_RULES as R } from '../config/clinicalRules'
import type { Alert, Patient } from '../types'
import { latestWith, lineStatus } from './partograph'

export function evaluateAlerts(p: Patient): Alert[] {
  if (p.status !== 'active') return []
  const alerts: Alert[] = []

  const line = lineStatus(p)
  if (line === 'action') {
    alerts.push({ key: 'action_line', code: 'action_line', severity: 'red', message: 'crossed the action line' })
  } else if (line === 'alert') {
    alerts.push({ key: 'alert_line', code: 'alert_line', severity: 'amber', message: 'crossed the alert line, slow progress' })
  }

  const fhr = latestWith(p, 'fhr_bpm')
  if (fhr) {
    const v = fhr.fhr_bpm!
    if (v < R.fhrLow) alerts.push({ key: `fhr_low:${fhr.id}`, code: 'fhr_low', severity: 'red', message: `fetal heart rate ${v}, below ${R.fhrLow}` })
    if (v > R.fhrHigh) alerts.push({ key: `fhr_high:${fhr.id}`, code: 'fhr_high', severity: 'red', message: `fetal heart rate ${v}, above ${R.fhrHigh}` })
  }

  const ctx = latestWith(p, 'contractions_per_10min')
  if (ctx && ctx.contractions_per_10min! > R.maxContractionsPer10Min) {
    alerts.push({ key: `tachysystole:${ctx.id}`, code: 'tachysystole', severity: 'red', message: `${ctx.contractions_per_10min} contractions in 10 minutes` })
  }

  const bp = latestWith(p, 'bp_systolic') ?? latestWith(p, 'bp_diastolic')
  if (bp) {
    const s = bp.bp_systolic
    const d = bp.bp_diastolic
    if ((s !== null && s >= R.bpSystolicHigh) || (d !== null && d >= R.bpDiastolicHigh)) {
      alerts.push({ key: `bp_high:${bp.id}`, code: 'bp_high', severity: 'red', message: `high BP ${s ?? '?'} by ${d ?? '?'}` })
    }
  }

  const temp = latestWith(p, 'temperature_c')
  if (temp && temp.temperature_c! >= R.tempHighC) {
    alerts.push({ key: `temp_high:${temp.id}`, code: 'temp_high', severity: 'red', message: `temperature ${temp.temperature_c} degrees` })
  }

  const liq = latestWith(p, 'liquor')
  if (liq?.liquor === 'meconium' && R.meconiumAlerts) {
    alerts.push({ key: 'meconium', code: 'meconium', severity: 'red', message: 'meconium-stained liquor' })
  } else if (liq?.liquor === 'blood') {
    alerts.push({ key: 'blood_liquor', code: 'blood_liquor', severity: 'amber', message: 'blood-stained liquor' })
  }

  return alerts
}

/** Alerts that have not been spoken yet. */
export function newAlerts(p: Patient): Alert[] {
  return evaluateAlerts(p).filter((a) => !p.announced.includes(a.key))
}

export type Status = 'green' | 'amber' | 'red' | 'closed'

export function patientStatus(p: Patient): Status {
  if (p.status !== 'active') return 'closed'
  const a = evaluateAlerts(p)
  if (a.some((x) => x.severity === 'red')) return 'red'
  if (a.some((x) => x.severity === 'amber')) return 'amber'
  return 'green'
}
