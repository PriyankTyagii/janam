import { useState } from 'react'
import { BedCard } from '../components/BedCard'
import { BedRow } from '../components/BedRow'
import { dueChecks } from '../lib/checks'
import { StatusIcon } from '../components/StatusChip'
import { runDemo } from '../demo/demo'
import { clockTime, useNow } from '../hooks'
import { clock } from '../lib/clock'
import { patientStatus, type Status } from '../lib/alerts'
import { useUI } from '../store/ui'
import { useWard } from '../store/ward'

function greeting(t: number): string {
  const h = new Date(t).getHours()
  if (h < 5 || h >= 21) return 'Night shift'
  if (h < 12) return 'Morning shift'
  if (h < 17) return 'Afternoon shift'
  return 'Evening shift'
}

function Count({ status, n, label }: { status: Status; n: number; label: string }) {
  const tone = status === 'red' ? 'text-crit' : status === 'amber' ? 'text-watch' : 'text-ok'
  return (
    <div className="min-w-0 rounded-2xl bg-paper px-3 py-2.5">
      <div className="flex items-center gap-1.5">
        <span className={n ? tone : 'text-ink-2/50'}><StatusIcon status={status} className="size-[18px]" /></span>
        <span className={`num text-[1.35rem] font-semibold leading-none ${n ? '' : 'text-ink-2/70'}`}>{n}</span>
      </div>
      <div className="mt-1 truncate text-[13px] text-ink-2">{label}</div>
    </div>
  )
}

export function WardView() {
  const ward = useWard()
  const ui = useUI()
  const now = useNow(1000)
  const active = ward.patients.filter((p) => p.status === 'active')
  const order = { red: 0, amber: 1, green: 2, closed: 3 }
  active.sort((a, b) => order[patientStatus(a)] - order[patientStatus(b)] || a.bed - b.bed)
  const delivered = ward.patients.filter((p) => p.status === 'delivered').sort((a, b) => (b.delivery?.at ?? 0) - (a.delivery?.at ?? 0))
  const counts = { red: 0, amber: 0, green: 0 }
  for (const p of active) {
    const s = patientStatus(p)
    if (s !== 'closed') counts[s]++
  }
  const headline = active.length
    ? `${active.length} ${active.length === 1 ? 'woman' : 'women'} in labour`
    : delivered.length
      ? 'No one in labour right now'
      : 'Your ward is ready'
  const sub = !active.length
    ? delivered.length
      ? `${delivered.length} delivered this shift.`
      : 'Speak to start a chart. Nothing to type, nothing to tap.'
    : counts.red
      ? `${counts.red} ${counts.red === 1 ? 'bed needs' : 'beds need'} review now.`
      : counts.amber
        ? 'Keep a close eye on the amber beds.'
        : 'Every bed is on track.'

  return (
    <div className="space-y-5">
      <section className="rounded-[28px] bg-brand-tint p-5 sm:p-6" aria-labelledby="ward-title">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="num text-[14px] font-medium text-ink-2">
              {greeting(now)}, {clockTime(now)}
            </p>
            <h1 id="ward-title" className="mt-1 text-[1.8rem] font-bold leading-tight">{headline}</h1>
            <p className={`mt-1 text-[16px] ${counts.red ? 'font-semibold text-crit' : 'text-ink-2'}`}>{sub}</p>
          </div>
          <div className="flex flex-col gap-3 md:items-end">
            {active.length > 0 && (
              <div className="grid grid-cols-3 gap-2 md:w-[24rem]">
                <Count status="red" n={counts.red} label="Need review" />
                <Count status="amber" n={counts.amber} label="Watch closely" />
                <Count status="green" n={counts.green} label="On track" />
              </div>
            )}
            {!clock.isVirtual && !ui.demo.running && (
              <button type="button" data-testid="run-demo" onClick={() => void runDemo()} className="btn btn-primary self-start md:self-end">
                <svg viewBox="0 0 20 20" className="size-4" aria-hidden><path d="M6 4.5v11l9-5.5z" fill="currentColor" /></svg>
                Run demo shift
              </button>
            )}
          </div>
        </div>
      </section>

      {active.length === 0 && (
        <section className="card p-6">
          <h2 className="text-[1.2rem] font-semibold">Start a chart by voice</h2>
          <ol className="mt-3 space-y-2.5 text-[16px] text-ink-2">
            <li className="flex gap-3"><span className="num grid size-7 shrink-0 place-items-center rounded-full bg-brand-tint text-[14px] font-semibold text-brand">1</span>Say “Janam”, or tap the mic below.</li>
            <li className="flex gap-3"><span className="num grid size-7 shrink-0 place-items-center rounded-full bg-brand-tint text-[14px] font-semibold text-brand">2</span><span>
              Say <span className="font-semibold text-ink">“New patient Bed 1, active labour, four centimetre.”</span>
              <span className="block text-[14px]">That admits Bed 1 with the cervix open 4 cm, the start of active labour on the partograph.</span>
            </span></li>
            <li className="flex gap-3"><span className="num grid size-7 shrink-0 place-items-center rounded-full bg-brand-tint text-[14px] font-semibold text-brand">3</span>Janam starts the partograph and confirms it aloud.</li>
          </ol>
          <p className="mt-4 text-[14px] text-ink-2">No microphone handy? Run the demo shift above: it replays a sample labour in about a minute.</p>
        </section>
      )}

      {active.length > 0 && <BedList active={active} now={now} highlight={ui.lastUpdated} />}

      {delivered.length > 0 && (
        <section>
          <h2 className="mb-2 text-[1.1rem] font-semibold text-ink-2">Delivered this shift</h2>
          <ul className="card divide-y divide-line overflow-hidden">
            {delivered.map((p) => (
              <li key={p.id}>
                <a href={`#/bed/${p.id}`} className="flex min-h-14 items-center gap-4 px-5 py-3 hover:bg-raised">
                  <span className="text-[17px] font-semibold">Bed {p.bed}</span>
                  <span className="text-[15px] text-ink-2">
                    {p.delivery?.timeLabel ?? clockTime(p.delivery?.at ?? p.admittedAt)}
                    {p.delivery?.sex ? `, baby ${p.delivery.sex}` : ''}
                  </span>
                  <span className="ml-auto text-[15px] font-semibold text-brand">Print partograph</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

type Filter = 'all' | 'red' | 'amber' | 'due'

/** Cards for a small ward; a filterable, searchable list once there are many beds. */
function BedList({ active, now, highlight }: { active: ReturnType<typeof useWard>['patients']; now: number; highlight: string | null }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [view, setView] = useState<'auto' | 'cards' | 'list'>('auto')
  const many = active.length > 12
  const list = view === 'list' || (view === 'auto' && many)
  const counts = {
    all: active.length,
    red: active.filter((p) => patientStatus(p) === 'red').length,
    amber: active.filter((p) => patientStatus(p) === 'amber').length,
    due: active.filter((p) => dueChecks(p, now).length > 0).length,
  }
  const shown = active.filter((p) => {
    if (query.trim() && !String(p.bed).startsWith(query.trim())) return false
    if (filter === 'red') return patientStatus(p) === 'red'
    if (filter === 'amber') return patientStatus(p) === 'amber'
    if (filter === 'due') return dueChecks(p, now).length > 0
    return true
  })
  const chip = (f: Filter, label: string) => (
    <button
      type="button"
      onClick={() => setFilter(f)}
      aria-pressed={filter === f}
      data-testid={`filter-${f}`}
      className={`chip min-h-10 border ${filter === f ? 'border-transparent bg-ink text-bg' : 'border-line bg-paper text-ink'}`}
    >
      {label} <span className="num opacity-70">{counts[f]}</span>
    </button>
  )
  return (
    <section className="space-y-3" aria-label="Beds">
      {(many || filter !== 'all' || query) && (
        <div className="flex flex-wrap items-center gap-2">
          {chip('all', 'All')}
          {chip('red', 'Needs review')}
          {chip('amber', 'Watch')}
          {chip('due', 'Checks due')}
          <input
            type="search"
            inputMode="numeric"
            aria-label="Find a bed"
            placeholder="Bed no."
            data-testid="bed-search"
            value={query}
            onChange={(e) => setQuery(e.target.value.replace(/\D/g, ''))}
            className="field !min-h-10 !w-28"
          />
          <button type="button" className="btn btn-secondary !min-h-10 ml-auto" onClick={() => setView(list ? 'cards' : 'list')}>
            {list ? 'Show cards' : 'Show list'}
          </button>
        </div>
      )}
      {list ? (
        <ul className="card divide-y divide-line overflow-hidden" data-testid="bed-list">
          <li aria-hidden className="hidden grid-cols-[4rem_1.4fr_repeat(3,5.5rem)_1fr] gap-3 px-4 py-2 text-[13px] font-semibold text-ink-2 sm:grid">
            <span>Bed</span>
            <span>Alerts</span>
            <span>Cervix</span>
            <span>FHR</span>
            <span>BP</span>
            <span className="text-right">Next check</span>
          </li>
          {shown.map((p) => (
            <BedRow key={p.id} p={p} now={now} />
          ))}
        </ul>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shown.map((p) => (
            <BedCard key={p.id} p={p} now={now} highlight={highlight === p.id} />
          ))}
        </div>
      )}
      {!shown.length && <p className="card p-5 text-ink-2">No beds match. Clear the filter or search.</p>}
    </section>
  )
}
