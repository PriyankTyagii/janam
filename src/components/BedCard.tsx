import { ago } from '../hooks'
import { evaluateAlerts, patientStatus } from '../lib/alerts'
import { activeStart, dueFlags, hoursSince, lastCheck, latestValues, latestWith } from '../lib/partograph'
import { fmtNum } from '../lib/summary'
import type { FieldKey, Patient } from '../types'
import { MiniTrace } from './MiniTrace'
import { StatusChip } from './StatusChip'

function isLow(p: Patient, field: FieldKey): boolean {
  return latestWith(p, field)?.lowConfidence.includes(field) ?? false
}

function Vital({ label, value, unit, low, flagged }: { label: string; value: string | null; unit?: string; low?: boolean; flagged?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[15px] text-ink-2">{label}</div>
      <div className={`num text-[1.7rem] font-bold leading-tight ${flagged ? 'text-crit' : ''} ${low ? 'low-conf' : ''}`} title={low ? 'Low confidence: please verify' : undefined}>
        {value ?? <span className="text-ink-2/60">–</span>}
        {value && unit && <span className="ml-1 text-base font-medium text-ink-2">{unit}</span>}
      </div>
    </div>
  )
}

export function BedCard({ p, now, highlight }: { p: Patient; now: number; highlight?: boolean }) {
  const status = patientStatus(p)
  const v = latestValues(p)
  const alerts = evaluateAlerts(p)
  const start = activeStart(p)
  const due = dueFlags(p, now)
  const codes = new Set(alerts.map((a) => a.code))
  const red = status === 'red'

  return (
    <a
      href={`#/bed/${p.id}`}
      data-testid={`bed-card-${p.bed}`}
      data-status={status}
      className={`graph-paper block rounded-2xl border-2 p-5 transition-colors ${
        red ? 'border-crit bg-crit-tint' : status === 'amber' ? 'border-watch bg-paper' : 'border-line bg-paper hover:border-ink-2'
      } ${highlight ? 'just-updated' : ''}`}
      aria-label={`Bed ${p.bed}, ${status === 'red' ? 'needs review' : status === 'amber' ? 'watch closely' : 'on track'}. Open partograph.`}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[1.9rem] font-extrabold tracking-tight">Bed {p.bed}</h2>
        <StatusChip status={status} />
      </div>

      <div className="mt-3 flex items-end justify-between gap-4">
        <div>
          <div className="text-[15px] text-ink-2">Dilation</div>
          <div className={`num text-[4.5rem] font-extrabold leading-[0.95] ${isLow(p, 'cervical_dilation_cm') ? 'low-conf' : ''}`}>
            {v.cervical_dilation_cm != null ? fmtNum(v.cervical_dilation_cm) : '–'}
            <span className="ml-1.5 text-2xl font-bold text-ink-2">cm</span>
          </div>
          <div className="mt-1 text-[15px] text-ink-2">
            {start ? `${fmtNum(Math.round(hoursSince(start.t0, now) * 10) / 10)} h in active labour` : 'Latent phase'}
          </div>
        </div>
        <MiniTrace p={p} now={now} />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-3">
        <Vital label="Fetal heart" value={v.fhr_bpm != null ? String(v.fhr_bpm) : null} unit="bpm" low={isLow(p, 'fhr_bpm')} flagged={codes.has('fhr_low') || codes.has('fhr_high')} />
        <Vital label="Contractions" value={v.contractions_per_10min != null ? String(v.contractions_per_10min) : null} unit="/10 min" low={isLow(p, 'contractions_per_10min')} flagged={codes.has('tachysystole')} />
        <Vital label="BP" value={v.bp_systolic != null ? `${v.bp_systolic}/${v.bp_diastolic ?? '?'}` : null} low={isLow(p, 'bp_systolic')} flagged={codes.has('bp_high')} />
      </div>

      {alerts.length > 0 && (
        <ul className={`mt-3 space-y-1 text-[17px] font-bold ${red ? 'text-crit' : 'text-watch'}`}>
          {alerts.map((a) => (
            <li key={a.key} className="first-letter:uppercase">{a.message}</li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2 text-[15px] text-ink-2">
        <span>Checked {ago(now - lastCheck(p))}</span>
        {due.fhrDue && <span className="rounded-md bg-watch-tint px-2 py-0.5 font-bold text-watch">FHR due</span>}
        {due.dilationDue && <span className="rounded-md bg-watch-tint px-2 py-0.5 font-bold text-watch">PV due</span>}
      </div>
    </a>
  )
}
