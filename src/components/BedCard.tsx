import { ago } from '../hooks'
import { evaluateAlerts, patientStatus } from '../lib/alerts'
import { dueChecks, joinLabels } from '../lib/checks'
import { activeStart, hoursSince, lastCheck, latestValues, latestWith } from '../lib/partograph'
import { fmtNum } from '../lib/summary'
import type { FieldKey, Patient } from '../types'
import { MiniTrace } from './MiniTrace'
import { StatusChip, StatusIcon } from './StatusChip'

function isLow(p: Patient, field: FieldKey): boolean {
  return latestWith(p, field)?.lowConfidence.includes(field) ?? false
}

function Vital({ label, value, unit, low, flagged }: { label: string; value: string | null; unit?: string; low?: boolean; flagged?: boolean }) {
  return (
    <div className={`min-w-0 rounded-2xl px-3 py-2.5 ${flagged ? 'bg-crit-tint' : 'bg-raised'}`}>
      <div className="text-[13px] font-medium text-ink-2">{label}</div>
      <div
        className={`num mt-0.5 truncate text-[clamp(1.15rem,5.2vw,1.45rem)] font-semibold leading-tight ${flagged ? 'text-crit' : ''} ${low ? 'low-conf' : ''}`}
        title={low ? 'Low confidence: please verify' : undefined}
      >
        {value ?? <span className="text-ink-2/50">–</span>}
        {value && unit && <span className="ml-1 text-[13px] font-medium text-ink-2">{unit}</span>}
      </div>
    </div>
  )
}

export function BedCard({ p, now, highlight }: { p: Patient; now: number; highlight?: boolean }) {
  const status = patientStatus(p)
  const v = latestValues(p)
  const alerts = evaluateAlerts(p)
  const start = activeStart(p)
  const due = dueChecks(p, now)
  const codes = new Set(alerts.map((a) => a.code))
  const red = status === 'red'

  return (
    <a
      href={`#/bed/${p.id}`}
      data-testid={`bed-card-${p.bed}`}
      data-status={status}
      className={`card min-w-0 p-5 ${red ? '!border-crit !bg-crit-tint' : status === 'amber' ? '!border-watch-line' : 'hover:!border-brand/40'} ${highlight ? 'just-updated' : ''}`}
      aria-label={`Bed ${p.bed}, ${status === 'red' ? 'needs review' : status === 'amber' ? 'watch closely' : 'on track'}. Open partograph.`}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[1.5rem] font-bold">Bed {p.bed}</h2>
        <StatusChip status={status} />
      </div>

      <div className="mt-3 flex items-center justify-between gap-4">
        <div>
          <div className="text-[13px] font-medium text-ink-2">Cervix open</div>
          <div className={`num text-[3.6rem] font-semibold leading-none ${isLow(p, 'cervical_dilation_cm') ? 'low-conf' : ''}`}>
            {v.cervical_dilation_cm != null ? fmtNum(v.cervical_dilation_cm) : '–'}
            <span className="ml-1 text-xl font-medium text-ink-2">cm</span>
          </div>
          <div className="mt-1.5 text-[14px] text-ink-2">
            {start ? `${fmtNum(Math.round(hoursSince(start.t0, now) * 10) / 10)} h in active labour` : 'Latent phase'}
          </div>
        </div>
        <div className={`rounded-2xl px-2 py-1.5 ${red ? 'bg-paper/70' : 'bg-raised'}`}>
          <MiniTrace p={p} now={now} />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <Vital label="Baby heart" value={v.fhr_bpm != null ? String(v.fhr_bpm) : null} unit="bpm" low={isLow(p, 'fhr_bpm')} flagged={codes.has('fhr_low') || codes.has('fhr_high')} />
        <Vital label="Contractions" value={v.contractions_per_10min != null ? String(v.contractions_per_10min) : null} unit="/10m" low={isLow(p, 'contractions_per_10min')} flagged={codes.has('tachysystole')} />
        <Vital label="BP" value={v.bp_systolic != null ? `${v.bp_systolic}/${v.bp_diastolic ?? '?'}` : null} low={isLow(p, 'bp_systolic')} flagged={codes.has('bp_high')} />
      </div>

      {alerts.length > 0 && (
        <ul className={`mt-3 space-y-1 text-[15px] font-semibold ${red ? 'text-crit' : 'text-watch'}`}>
          {alerts.map((a) => (
            <li key={a.key} className="flex items-center gap-2">
              <StatusIcon status={a.severity === 'red' ? 'red' : 'amber'} className="size-4 shrink-0" />
              <span className="first-letter:uppercase">{a.message}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2 text-[14px] text-ink-2">
        <span>Checked {ago(now - lastCheck(p))}</span>
        {due.length > 0 && (
          <span className="chip !py-0.5 !whitespace-normal bg-watch-tint text-watch" data-testid={`due-${p.bed}`}>
            Due: {joinLabels(due.slice(0, 3).map((d) => d.label))}{due.length > 3 ? ` +${due.length - 3}` : ''}
          </span>
        )}
      </div>
    </a>
  )
}
