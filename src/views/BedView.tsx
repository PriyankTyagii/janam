import { PartographChart, ReadingsTable, VitalsCharts } from '../components/Charts'
import { StatusChip } from '../components/StatusChip'
import { ago, clockTime, useNow } from '../hooks'
import { evaluateAlerts, patientStatus } from '../lib/alerts'
import { activeStart, hoursSince, lastCheck, lineStatus } from '../lib/partograph'
import { fmtNum } from '../lib/summary'
import { patchUI } from '../store/ui'
import { useWard } from '../store/ward'

const LINE_TEXT = {
  none: 'Alert line starts at the first examination of 4 cm or more.',
  normal: 'Progress is on or left of the alert line.',
  alert: 'Progress is right of the alert line. Re-assess and watch closely.',
  action: 'Progress has reached the action line. Senior review or referral needed.',
  complete: 'Fully dilated.',
}

export function BedView({ id }: { id: string }) {
  const ward = useWard()
  const now = useNow(2000)
  const p = ward.patients.find((x) => x.id === id)
  if (!p) {
    return (
      <div className="rounded-2xl border border-line bg-paper p-6">
        <p className="text-[1.2rem] font-bold">This chart is not on this device.</p>
        <a href="#/" className="mt-3 inline-block font-bold text-data">Back to the ward</a>
      </div>
    )
  }
  const status = patientStatus(p)
  const alerts = evaluateAlerts(p)
  const start = activeStart(p)
  const line = lineStatus(p)
  const red = alerts.some((a) => a.severity === 'red')

  return (
    <div className="space-y-5" data-testid="bed-view">
      <div className="flex flex-wrap items-center gap-3">
        <a href="#/" className="rounded-lg border-2 border-line px-3 py-1.5 text-[16px] font-bold">Ward</a>
        <h1 className="text-[2.2rem] font-extrabold tracking-tight">Bed {p.bed}</h1>
        <StatusChip status={status} size="lg" />
        <div className="ml-auto flex flex-wrap gap-2">
          {red && (
            <button type="button" onClick={() => patchUI({ referralFor: p.id })} className="rounded-xl bg-crit px-4 py-2.5 text-[17px] font-bold text-white dark:text-[#2a0b0d]">
              Send referral
            </button>
          )}
          <a href={`#/print/${p.id}`} className="rounded-xl border-2 border-line px-4 py-2.5 text-[17px] font-bold" data-testid="print-link">
            Print partograph
          </a>
        </div>
      </div>

      {p.status === 'delivered' && (
        <div className="rounded-2xl border-2 border-ok bg-ok-tint p-5" data-testid="delivered-banner">
          <p className="text-[1.3rem] font-extrabold text-ok">
            Delivered{p.delivery?.timeLabel ? ` at ${p.delivery.timeLabel}` : ''}
            {p.delivery?.sex ? `, baby ${p.delivery.sex}` : ''}
            {p.delivery?.criedAtBirth === true ? ', cried at birth' : p.delivery?.criedAtBirth === false ? ', did not cry at birth' : ''}
          </p>
          <p className="mt-1 text-[17px]">Chart closed. Print the partograph for the case sheet.</p>
          <a href={`#/print/${p.id}`} className="mt-3 inline-block rounded-xl bg-ok px-5 py-3 text-[18px] font-bold text-white dark:text-[#06210f]">
            Open printable partograph
          </a>
        </div>
      )}

      <section className="graph-paper rounded-2xl border-2 border-line bg-paper p-4">
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 px-1">
          <h2 className="text-[1.25rem] font-bold">Cervical dilation (cm)</h2>
          <span className="text-[16px] text-ink-2">
            Admitted {clockTime(p.admittedAt)}
            {start ? `, ${fmtNum(Math.round(hoursSince(start.t0, now) * 10) / 10)} h in active labour` : ''}, checked {ago(now - lastCheck(p))}
          </span>
        </div>
        <PartographChart p={p} now={now} />
        <p className={`px-1 text-[17px] font-bold ${line === 'action' ? 'text-crit' : line === 'alert' ? 'text-watch' : 'text-ink-2'}`} data-testid="line-status">
          {LINE_TEXT[line]}
        </p>
      </section>

      {alerts.length > 0 && (
        <ul className={`rounded-2xl border-2 p-4 text-[18px] font-bold ${red ? 'border-crit bg-crit-tint text-crit' : 'border-watch bg-watch-tint text-watch'}`}>
          {alerts.map((a) => (
            <li key={a.key} className="first-letter:uppercase">{a.message}</li>
          ))}
        </ul>
      )}

      <VitalsCharts p={p} now={now} />

      <section>
        <h2 className="mb-2 text-[1.2rem] font-bold">All readings</h2>
        <ReadingsTable p={p} />
        <p className="mt-2 text-[15px] text-ink-2">Values in amber with a dotted underline were heard with low confidence. Please verify them.</p>
      </section>
    </div>
  )
}
