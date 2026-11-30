import { StatusIcon } from '../components/StatusChip'
import { respond } from '../engine/voice'
import { clockTime, useNow } from '../hooks'
import { phraseReply } from '../config/languages'
import { notifyConfigured } from '../services/notify'
import { settings } from '../store/settings'
import { acknowledgeBed, openAlerts, useWard } from '../store/ward'
import type { AlertEvent } from '../types'

function minutes(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60_000))
  return m < 1 ? 'under a minute' : m === 1 ? '1 min' : `${m} min`
}

function Row({ a, now, open }: { a: AlertEvent; now: number; open: boolean }) {
  const red = a.severity === 'red'
  return (
    <li className={`card flex flex-wrap items-center gap-x-4 gap-y-2 p-4 ${open && red ? '!border-crit !bg-crit-tint' : ''}`} data-testid={open ? `open-alert-${a.bed}` : undefined}>
      <span className={red ? 'text-crit' : 'text-watch'}>
        <StatusIcon status={red ? 'red' : 'amber'} className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <a href={`#/bed/${a.patientId}`} className="text-[17px] font-semibold hover:underline">
          Bed {a.bed}: <span className="first-letter:uppercase">{a.message}</span>
        </a>
        <p className="text-[14px] text-ink-2">
          Raised {clockTime(a.raisedAt)}
          {open ? `, open for ${minutes(now - a.raisedReal)}` : a.ackAt ? `, acknowledged ${clockTime(a.ackAt)}${a.ackBy ? ` by ${a.ackBy}` : ''} (after ${minutes(a.ackAt - a.raisedAt)})` : a.retractedAt ? ', retracted: the entry was undone' : ', closed at delivery'}
          {a.notified.length ? `. Doctor notified ${a.notified.length > 1 ? `${a.notified.length} times` : clockTime(a.notified[0])}` : ''}
        </p>
      </div>
      {open && (
        <button
          type="button"
          className="btn btn-primary"
          data-testid={`ack-${a.bed}`}
          onClick={() => {
            acknowledgeBed(a.bed)
            void respond({ ...phraseReply(settings.get().lang, 'ackDone', { b: a.bed }), kind: 'ok', acknowledgedBed: a.bed })
          }}
        >
          Acknowledge
        </button>
      )}
    </li>
  )
}

export function AlertsView() {
  const ward = useWard()
  const now = useNow(5000)
  const open = openAlerts(ward).sort((a, b) => (a.severity === b.severity ? a.raisedReal - b.raisedReal : a.severity === 'red' ? -1 : 1))
  const openIds = new Set(open.map((a) => a.id))
  const past = [...(ward.alerts ?? [])].filter((a) => !openIds.has(a.id)).reverse()
  const acked = past.filter((a) => a.ackAt)
  const avg = acked.length ? acked.reduce((s, a) => s + (a.ackAt! - a.raisedAt), 0) / acked.length : null

  return (
    <div className="space-y-5" data-testid="alerts-view">
      <section className={`rounded-[28px] p-5 sm:p-6 ${open.length ? 'bg-crit-tint' : 'bg-ok-tint'}`}>
        <h1 className="text-[1.8rem] font-bold">{open.length ? `${open.length} open ${open.length === 1 ? 'alert' : 'alerts'}` : 'No open alerts'}</h1>
        <p className="mt-1 text-[16px] text-ink-2">
          {open.length ? 'Say “Bed 2, dekh liya” or tap Acknowledge once someone is attending.' : 'Every alert this shift has been acknowledged.'}
          {avg !== null && ` Average time to acknowledge: ${minutes(avg)}.`}
        </p>
        <p className="mt-2 text-[14px] text-ink-2">
          {notifyConfigured()
            ? 'The on-call doctor gets a push notification for every alert, and again if it stays open.'
            : 'Doctor notifications are off. Turn them on in Settings so the on-call doctor’s phone buzzes for every alert.'}
        </p>
      </section>

      {open.length > 0 && (
        <ul className="space-y-3">
          {open.map((a) => (
            <Row key={a.id} a={a} now={now} open />
          ))}
        </ul>
      )}

      {past.length > 0 && (
        <section>
          <h2 className="mb-2 text-[1.1rem] font-semibold text-ink-2">Alert log</h2>
          <ul className="space-y-2">
            {past.map((a) => (
              <Row key={a.id} a={a} now={now} open={false} />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
