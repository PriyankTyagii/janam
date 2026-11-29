import { ago } from '../hooks'
import { evaluateAlerts, patientStatus } from '../lib/alerts'
import { dueChecks, joinLabels } from '../lib/checks'
import { lastCheck, latestValues } from '../lib/partograph'
import { fmtNum } from '../lib/summary'
import type { Patient } from '../types'
import { StatusIcon } from './StatusChip'

/** One line per bed, for wards with many beds. */
export function BedRow({ p, now }: { p: Patient; now: number }) {
  const status = patientStatus(p)
  const v = latestValues(p)
  const alerts = evaluateAlerts(p)
  const due = dueChecks(p, now)
  const tone = status === 'red' ? 'text-crit' : status === 'amber' ? 'text-watch' : 'text-ok'
  return (
    <li>
      <a
        href={`#/bed/${p.id}`}
        data-testid={`bed-row-${p.bed}`}
        data-status={status}
        className={`grid min-h-14 grid-cols-[3.5rem_1fr_auto] items-center gap-3 px-4 py-2.5 hover:bg-raised sm:grid-cols-[4rem_1.4fr_repeat(3,5.5rem)_1fr] ${status === 'red' ? 'bg-crit-tint' : ''}`}
      >
        <span className="flex items-center gap-1.5">
          <span className={tone}><StatusIcon status={status} className="size-[18px]" /></span>
          <span className="num text-[17px] font-semibold">{p.bed}</span>
        </span>
        <span className="min-w-0">
          <span className={`block truncate text-[15px] font-medium ${alerts.length ? tone : 'text-ink-2'}`}>
            {alerts.length ? alerts.map((a) => a.message).join(', ') : 'On track'}
          </span>
          <span className="block truncate text-[13px] text-ink-2 sm:hidden">
            {v.cervical_dilation_cm != null ? `${fmtNum(v.cervical_dilation_cm)} cm` : ''}{v.fhr_bpm != null ? `, FHR ${v.fhr_bpm}` : ''}{due.length ? `, due: ${joinLabels(due.slice(0, 2).map((d) => d.label))}` : ''}
          </span>
        </span>
        <span className="num hidden text-[16px] sm:block">{v.cervical_dilation_cm != null ? `${fmtNum(v.cervical_dilation_cm)} cm` : '–'}</span>
        <span className="num hidden text-[16px] sm:block">{v.fhr_bpm ?? '–'}</span>
        <span className="num hidden text-[16px] sm:block">{v.bp_systolic != null ? `${v.bp_systolic}/${v.bp_diastolic ?? '?'}` : '–'}</span>
        <span className="text-right text-[13px] text-ink-2">
          <span className="hidden sm:inline">{due.length ? <span className="font-semibold text-watch">Due: {joinLabels(due.slice(0, 2).map((d) => d.label))}</span> : `Checked ${ago(now - lastCheck(p))}`}</span>
          <span className="sm:hidden">{ago(now - lastCheck(p))}</span>
        </span>
      </a>
    </li>
  )
}
