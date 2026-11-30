import { useState } from 'react'
import { BedCard } from '../components/BedCard'
import { BedRow } from '../components/BedRow'
import { dueChecks } from '../lib/checks'
import { StatusIcon } from '../components/StatusChip'
import { runDemo } from '../demo/demo'
import { processTranscript } from '../engine/voice'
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

  const demoButton = !clock.isVirtual && !ui.demo.running

  if (active.length === 0 && delivered.length === 0) {
    return <EmptyWard now={now} demoButton={demoButton} />
  }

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
            {demoButton && (
              <button type="button" data-testid="run-demo" onClick={() => void runDemo()} className="btn btn-primary !rounded-full self-start md:self-end">
                <svg viewBox="0 0 20 20" className="size-4" aria-hidden><path d="M6 4.5v11l9-5.5z" fill="currentColor" /></svg>
                Run demo shift
              </button>
            )}
          </div>
        </div>
      </section>


      {active.length > 0 && <BedList active={active} now={now} highlight={ui.lastUpdated} />}

      {active.length > 0 && !ui.demo.running && <PhraseGuide bed={active[0].bed} />}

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

const MIC = (
  <svg viewBox="0 0 24 24" className="size-5" aria-hidden><rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor" /><path d="M5 11.5a7 7 0 0014 0M12 18.5V22" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" /></svg>
)

/** One thing the nurse can say. Tapping it runs the same command, for trying Janam without a microphone. */
function Phrase({ say, means, testid }: { say: string; means: string; testid?: string }) {
  return (
    <li>
      <button
        type="button"
        data-testid={testid}
        onClick={() => void processTranscript(say)}
        className="group flex h-full w-full items-start gap-3 rounded-[22px] border border-line bg-paper p-4 text-left transition-[transform,border-color,box-shadow] hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-[0_14px_30px_-18px_rgba(36,31,107,0.45)] active:translate-y-0"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-tint text-[#5b4bdb] transition-colors group-hover:bg-brand group-hover:text-brand-ink">{MIC}</span>
        <span className="min-w-0">
          <span className="block text-[16px] font-semibold leading-snug">“{say}”</span>
          <span className="mt-1 block text-[14px] leading-snug text-ink-2">{means}</span>
        </span>
      </button>
    </li>
  )
}

function Bubble({ who, children, tone = 'plain' }: { who: 'nurse' | 'janam'; children: React.ReactNode; tone?: 'plain' | 'ok' | 'ask' }) {
  const nurse = who === 'nurse'
  return (
    <div className={`flex ${nurse ? 'justify-end' : 'justify-start'}`}>
      <p
        className={`max-w-[88%] rounded-[18px] px-4 py-2.5 text-[15px] leading-snug ${
          nurse ? 'rounded-br-md bg-brand text-brand-ink' : tone === 'ask' ? 'rounded-bl-md bg-watch-tint font-medium text-watch' : 'rounded-bl-md bg-paper font-medium text-ink ring-1 ring-line'
        }`}
      >
        {children}
      </p>
    </div>
  )
}

const STEP_ICONS = [
  MIC,
  <svg key="w" viewBox="0 0 24 24" className="size-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" /></svg>,
  <svg key="c" viewBox="0 0 24 24" className="size-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19V5M4 19h16" /><path d="M7 15l4-4 3 2 5-6" /></svg>,
]

function EmptyWard({ now, demoButton }: { now: number; demoButton: boolean }) {
  return (
    <div className="space-y-6" data-testid="empty-ward">
      <section className="relative overflow-hidden rounded-[32px] bg-[radial-gradient(70%_120%_at_0%_0%,var(--brand-tint),transparent_65%),radial-gradient(60%_100%_at_100%_100%,color-mix(in_srgb,#ec4899_10%,transparent),transparent_60%)] p-6 ring-1 ring-line sm:p-8" aria-labelledby="ward-title">
        <div className="grid items-center gap-8 md:grid-cols-[1.1fr_1fr]">
          <div>
            <p className="num text-[14px] font-medium text-ink-2">{greeting(now)}, {clockTime(now)}</p>
            <h1 id="ward-title" className="mt-2 text-[clamp(2rem,4vw,2.8rem)] font-bold leading-[1.1] tracking-[-0.02em]">Your ward is ready</h1>
            <p className="mt-3 max-w-[26rem] text-[17px] leading-relaxed text-ink-2">
              Say <span className="font-semibold text-ink">“Janam”</span> and the reading. Janam starts the partograph, confirms aloud and asks for anything missing.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {demoButton && (
                <button type="button" data-testid="run-demo" onClick={() => void runDemo()} className="btn btn-primary !min-h-12 !rounded-full !px-6">
                  <svg viewBox="0 0 20 20" className="size-4" aria-hidden><path d="M6 4.5v11l9-5.5z" fill="currentColor" /></svg>
                  Run demo shift
                </button>
              )}
              <span className="flex items-center gap-2 text-[14px] text-ink-2">
                <span className="size-2 rounded-full bg-ok" aria-hidden /> Listening for “Janam”, or tap the mic below
              </span>
            </div>
          </div>
          <div className="space-y-2.5 rounded-[24px] bg-raised/70 p-4 ring-1 ring-line" aria-label="Example conversation">
            <Bubble who="nurse">New patient Bed 1, active labour, chaar centimetre</Bubble>
            <Bubble who="janam">Bed 1 admitted, 4 centimetre, chart started.</Bubble>
            <Bubble who="janam" tone="ask">Heart rate, contractions, pulse and BP also due. Say them now, or say skip.</Bubble>
          </div>
        </div>
      </section>

      <section aria-labelledby="try-title">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="try-title" className="text-[1.25rem] font-semibold">Try saying</h2>
          <span className="text-[14px] text-ink-2">Tap a card to try it without a microphone</span>
        </div>
        <ul className="grid gap-3 md:grid-cols-3">
          <Phrase testid="phrase-admit" say="New patient Bed 1, active labour, four centimetre" means="Admits Bed 1 with the cervix open 4 cm" />
          <Phrase say="नया पेशेंट बेड 2, पाँच सेंटीमीटर" means="The same in Hindi: admits Bed 2 at 5 cm" />
          <Phrase say="New patient Bed 3, chaar centimetre, dhadkan 140" means="Hinglish: Bed 3 at 4 cm, baby’s heart rate 140" />
        </ul>
      </section>

      <section aria-label="How it works">
        <ol className="grid gap-3 md:grid-cols-3">
          {[
            ['Say “Janam”', 'Or tap the mic. Janam beeps and listens; gloves stay on.'],
            ['Speak the reading', 'In your language, mixed with English: “dhadkan 140, BP 120 by 80”.'],
            ['Janam charts it', 'The partograph updates, Janam confirms aloud, and danger raises an alert.'],
          ].map(([t, b], k) => (
            <li key={t} className="flex gap-3 rounded-[22px] bg-raised/60 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-paper text-[#5b4bdb] ring-1 ring-line">{STEP_ICONS[k]}</span>
              <span>
                <span className="block text-[16px] font-semibold">{t}</span>
                <span className="mt-0.5 block text-[14px] leading-snug text-ink-2">{b}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

/** Once beds exist: the next things worth saying, aimed at a real bed. */
function PhraseGuide({ bed }: { bed: number }) {
  return (
    <section aria-labelledby="guide-title" className="pt-2">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="guide-title" className="text-[1.1rem] font-semibold">Try saying</h2>
        <span className="text-[14px] text-ink-2">Or tap to try it</span>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Phrase say={`Bed ${bed}, dhadkan 150, BP 120 by 80`} means="Records the baby’s heart rate and BP" />
        <Phrase say={`Bed ${bed}, chhe centimetre, teen contraction`} means="Cervix 6 cm, 3 contractions in 10 minutes" />
        <Phrase say={`Read Bed ${bed}`} means="Hear the latest values and the trend" />
        <Phrase say={`Bed ${bed}, dhadkan 172`} means="Too fast: raises an alert for the doctor" />
        <Phrase say="Galat hai" means="Undo the last entry" />
        <Phrase say="Handover" means="A spoken summary of every bed" />
      </ul>
    </section>
  )
}
