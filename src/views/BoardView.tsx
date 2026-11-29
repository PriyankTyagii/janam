import { useEffect, useState } from 'react'
import { StatusIcon } from '../components/StatusChip'
import { ago, useNow } from '../hooks'
import { fmtNum } from '../lib/summary'
import { subscribeWard, syncConfigured, type BedSnapshot } from '../services/sync'
import { useSettings } from '../store/settings'

const ORDER = { red: 0, amber: 1, green: 2, closed: 3 }

/** Nurses'-station board: every bed from every phone on this ward code, live. */
export function BoardView({ onSettings }: { onSettings: () => void }) {
  const s = useSettings()
  const now = useNow(5000)
  const [beds, setBeds] = useState<Map<number, BedSnapshot>>(new Map())
  const [live, setLive] = useState(false)

  useEffect(() => {
    setBeds(new Map())
    return subscribeWard(
      (snap) =>
        setBeds((prev) => {
          const cur = prev.get(snap.bed)
          if (cur && cur.sentAt > snap.sentAt) return prev
          const next = new Map(prev)
          next.set(snap.bed, snap)
          return next
        }),
      setLive,
    )
  }, [s.notifyTopic, s.notifyServer])

  if (!syncConfigured()) {
    return (
      <div className="card space-y-3 p-6" data-testid="board-view">
        <h1 className="text-[1.6rem] font-bold">Station board</h1>
        <p className="max-w-[60ch] text-[16px] text-ink-2">
          See every bed from every nurse’s phone on one screen, live. Turn on doctor notifications in Settings, then enter the same ward code on each phone and on this screen.
        </p>
        <button type="button" className="btn btn-primary" onClick={onSettings}>Open Settings</button>
      </div>
    )
  }

  const list = [...beds.values()].filter((b) => !b.delivered).sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.bed - b.bed)
  const red = list.filter((b) => b.status === 'red').length
  const phones = new Set(list.map((b) => b.by ?? 'unnamed')).size

  return (
    <div className="space-y-4" data-testid="board-view">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[28px] bg-brand-tint p-5">
        <div>
          <h1 className="text-[1.7rem] font-bold">Station board</h1>
          <p className="text-[15px] text-ink-2">
            Ward code <span className="num font-semibold text-ink">{s.notifyTopic}</span>. {list.length} beds from {phones} {phones === 1 ? 'nurse' : 'nurses'}
            {red ? <span className="font-semibold text-crit">, {red} {red === 1 ? 'needs' : 'need'} review</span> : ''}.
          </p>
        </div>
        <span className={`chip ${live ? 'bg-ok-tint text-ok' : 'bg-watch-tint text-watch'}`} data-testid="board-live">
          <span className={`size-2 rounded-full ${live ? 'bg-ok' : 'bg-watch-line'}`} />
          {live ? 'Live' : 'Connecting…'}
        </span>
      </section>

      {list.length === 0 ? (
        <p className="card p-5 text-ink-2">Waiting for the first bed update from a phone on this ward code.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((b) => (
            <li key={b.bed} data-testid={`board-bed-${b.bed}`} data-status={b.status} className={`card p-4 ${b.status === 'red' ? '!border-crit !bg-crit-tint' : b.status === 'amber' ? '!border-watch-line' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[1.25rem] font-bold">Bed {b.bed}</span>
                <span className={b.status === 'red' ? 'text-crit' : b.status === 'amber' ? 'text-watch' : 'text-ok'}>
                  <StatusIcon status={b.status} className="size-6" />
                </span>
              </div>
              <p className="num mt-1 text-[15px]">
                {b.dil != null ? `${fmtNum(b.dil)} cm` : '–'}, FHR {b.fhr ?? '–'}, BP {b.bp ?? '–'}
              </p>
              {b.alerts.length > 0 && (
                <p className={`mt-1 text-[15px] font-semibold first-letter:uppercase ${b.status === 'red' ? 'text-crit' : 'text-watch'}`}>
                  {b.alerts.join(', ')}
                  {b.open ? ` (${b.open} not acknowledged)` : ' (acknowledged)'}
                </p>
              )}
              <p className="mt-1 text-[13px] text-ink-2">
                {b.by ?? 'Nurse not set'}, updated {ago(now - b.sentAt)}
                {b.due.length ? `. Due: ${b.due.slice(0, 2).join(', ')}` : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
