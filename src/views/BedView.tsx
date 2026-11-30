import { PartographChart, ReadingsTable, VitalsCharts } from '../components/Charts'
import { StatusChip } from '../components/StatusChip'
import { ago, clockTime, useNow } from '../hooks'
import { evaluateAlerts, patientStatus } from '../lib/alerts'
import { activeStart, hoursSince, lastCheck, lineStatus } from '../lib/partograph'
import { fmtNum } from '../lib/summary'
import { phraseReply } from '../config/languages'
import { respond } from '../engine/voice'
import { settings } from '../store/settings'
import { patchUI } from '../store/ui'
import { acknowledgeBed, openAlerts, useWard } from '../store/ward'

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
      <div className="card p-6">
        <p className="text-[1.15rem] font-semibold">This chart is not on this device.</p>
        <a href="#/" className="btn btn-secondary mt-3">Back to the ward</a>
      </div>
    )
  }
  const status = patientStatus(p)
  const alerts = evaluateAlerts(p)
  const start = activeStart(p)
  const line = lineStatus(p)
  const red = alerts.some((a) => a.severity === 'red')
  const unacked = openAlerts(ward).filter((a) => a.patientId === p.id)

  return (
    <div className="space-y-5" data-testid="bed-view">
      <div className="flex flex-wrap items-center gap-3">
        <a href="#/" className="btn btn-secondary !px-3" aria-label="Back to ward"><svg viewBox="0 0 20 20" className="size-5" aria-hidden><path d="M12.5 4.5L7 10l5.5 5.5" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg></a>
        <h1 className="text-[2rem] font-bold">Bed {p.bed}</h1>
        <StatusChip status={status} size="lg" />
        <div className="ml-auto flex flex-wrap gap-2">
          {red && (
            <button type="button" onClick={() => patchUI({ referralFor: p.id })} className="btn btn-danger">
              Send referral
            </button>
          )}
          <a href={`#/print/${p.id}`} className="btn btn-secondary" data-testid="print-link">
            Print partograph
          </a>
        </div>
      </div>

      {p.status === 'delivered' && (
        <div className="rounded-[22px] bg-ok-tint p-5" data-testid="delivered-banner">
          <p className="text-[1.25rem] font-bold text-ok">
            Delivered{p.delivery?.timeLabel ? ` at ${p.delivery.timeLabel}` : ''}
            {p.delivery?.sex ? `, baby ${p.delivery.sex}` : ''}
            {p.delivery?.criedAtBirth === true ? ', cried at birth' : p.delivery?.criedAtBirth === false ? ', did not cry at birth' : ''}
          </p>
          <p className="mt-1 text-[17px]">Chart closed. Print the partograph for the case sheet.</p>
          <a href={`#/print/${p.id}`} className="btn btn-primary mt-3">
            Open printable partograph
          </a>
        </div>
      )}

      <section className="card p-4 sm:p-5">
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 px-1">
          <h2 className="text-[1.15rem] font-semibold">Cervical dilation (cm)</h2>
          <span className="text-[14px] text-ink-2">
            Admitted {clockTime(p.admittedAt)}
            {start ? `, ${fmtNum(Math.round(hoursSince(start.t0, now) * 10) / 10)} h in active labour` : ''}, checked {ago(now - lastCheck(p))}
          </span>
        </div>
        <PartographChart p={p} now={now} />
        <p className={`px-1 text-[15px] font-semibold ${line === 'action' ? 'text-crit' : line === 'alert' ? 'text-watch' : 'text-ink-2'}`} data-testid="line-status">
          {LINE_TEXT[line]}
        </p>
      </section>

      {alerts.length > 0 && (
        <ul className={`space-y-1 rounded-[22px] p-4 text-[16px] font-semibold ${red ? 'bg-crit-tint text-crit' : 'bg-watch-tint text-watch'}`}>
          {alerts.map((a) => (
            <li key={a.key} className="first-letter:uppercase">{a.message}</li>
          ))}
          {unacked.length > 0 && (
            <li className="pt-2">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  acknowledgeBed(p.bed)
                  void respond({ ...phraseReply(settings.get().lang, 'ackDone', { b: p.bed }), kind: 'ok', acknowledgedBed: p.bed })
                }}
              >
                Acknowledge alert
              </button>
            </li>
          )}
        </ul>
      )}

      <VitalsCharts p={p} now={now} />

      <section>
        <h2 className="mb-2 text-[1.15rem] font-semibold">All readings</h2>
        <ReadingsTable p={p} />
        <p className="mt-2 text-[15px] text-ink-2">Values in amber with a dotted underline were heard with low confidence. Please verify them.</p>
      </section>
    </div>
  )
}
