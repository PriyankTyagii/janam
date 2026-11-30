import { useState } from 'react'
import { AuthDialog } from '../components/AuthDialog'
import { BedCard } from '../components/BedCard'
import { Logo } from '../components/Header'
import { StatusIcon } from '../components/StatusChip'
import { runDemo } from '../demo/demo'
import { makeStressWard } from '../demo/stress'
import { buildReport } from '../lib/report'
import { continueAsGuest } from '../services/auth'
import { EMPTY_FIELDS } from '../store/ward'
import type { Patient, ReadingFields } from '../types'

const H = 3_600_000

/** Two real bed cards for the hero, rendered by the same component the ward uses. */
function samplePatients(now: number): Patient[] {
  const r = (h: number, f: Partial<ReadingFields>) => ({ ...EMPTY_FIELDS, ...f, id: `s${h}${f.fhr_bpm}`, time: now + h * H, lowConfidence: [] })
  return [
    {
      id: 'sample-2', bed: 2, admittedAt: now - 6.5 * H, status: 'active', announced: [], lastReminder: {},
      readings: [
        r(-6.5, { cervical_dilation_cm: 4, fhr_bpm: 136, contractions_per_10min: 2, bp_systolic: 118, bp_diastolic: 76, maternal_pulse: 84, temperature_c: 36.9, liquor: 'clear' }),
        r(-3, { cervical_dilation_cm: 5, fhr_bpm: 138, contractions_per_10min: 3 }),
        r(0, { cervical_dilation_cm: 5, fhr_bpm: 150, contractions_per_10min: 4, contraction_duration_sec: 35, bp_systolic: 120, bp_diastolic: 78 }),
      ],
    },
    {
      id: 'sample-1', bed: 1, admittedAt: now - 3 * H, status: 'active', announced: [], lastReminder: {},
      readings: [
        r(-3, { cervical_dilation_cm: 4, fhr_bpm: 142, contractions_per_10min: 2, bp_systolic: 118, bp_diastolic: 76, maternal_pulse: 82, temperature_c: 37, liquor: 'clear' }),
        r(-0.2, { cervical_dilation_cm: 7, fhr_bpm: 145, contractions_per_10min: 3, contraction_duration_sec: 40, maternal_pulse: 86 }),
      ],
    },
  ]
}

function Fact({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2 text-[15px] text-ink">
      <span className="grid size-6 place-items-center rounded-full bg-brand-tint text-brand">
        <svg viewBox="0 0 20 20" className="size-3.5" aria-hidden><path d="M5 10.5l3 3L15 7" stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
      {children}
    </li>
  )
}

function Bubble({ who, children, tone = 'plain' }: { who: 'nurse' | 'janam'; children: React.ReactNode; tone?: 'plain' | 'ask' | 'alert' }) {
  const nurse = who === 'nurse'
  return (
    <div className={`flex ${nurse ? 'justify-end' : 'justify-start'}`}>
      <p
        className={`max-w-[85%] rounded-[18px] px-4 py-2.5 text-[15px] leading-snug ${
          nurse ? 'rounded-br-md bg-brand text-brand-ink' : tone === 'alert' ? 'rounded-bl-md bg-crit-tint font-semibold text-crit' : tone === 'ask' ? 'rounded-bl-md bg-watch-tint font-semibold text-watch' : 'rounded-bl-md bg-raised text-ink'
        }`}
      >
        {children}
      </p>
    </div>
  )
}

const STEPS = [
  {
    title: 'The nurse speaks',
    body: 'Gloves on, phone on the stand. She says the reading the way she would tell a colleague, in Hindi, Tamil, Kannada or any mix with English.',
    ui: <Bubble who="nurse">Bed 2, paanch centimetre, dhadkan 150, das minute mein chaar contraction</Bubble>,
  },
  {
    title: 'Janam charts it and asks',
    body: 'It plots the partograph, confirms aloud, and asks for anything missing or overdue on the WHO schedule. Strange values are asked back, never saved silently.',
    ui: <Bubble who="janam" tone="ask">Bed 2, how long do the contractions last?</Bubble>,
  },
  {
    title: 'The right people know',
    body: 'Crossing the action line turns the bed red, is spoken on the ward and buzzes the on-call doctor’s phone until someone acknowledges it.',
    ui: <Bubble who="janam" tone="alert">Alert, Bed 2: crossed the action line.</Bubble>,
  },
]

const HOSPITAL = [
  ['Alerts that need a reply', 'Every alert stays open until a nurse says “dekh liya”. Unanswered ones are repeated and escalated.'],
  ['Push to the on-call doctor', 'A notification on the doctor’s phone for every alert, and again if no one has acknowledged it in 10 minutes.'],
  ['One board for many phones', 'Each nurse charts her own beds; the station board shows the whole ward, live.'],
  ['Comfortable at 200 beds', 'Filter to the beds that need review, find any bed by number, or just say “Read bed 150”.'],
  ['A shift report you can sign', 'Checks done on schedule, every alert with who acknowledged it and how fast, and every sentence Janam heard.'],
  ['Runs on the phone', 'Charting, alerts and the partograph are worked out on the phone itself. Speech services and doctor alerts use the network when it is there.'],
]

export function Landing() {
  const [auth, setAuth] = useState<null | 'signin' | 'signup'>(null)
  const [now] = useState(() => Date.now())
  const patients = samplePatients(now)
  const [report] = useState(() => buildReport(makeStressWard(200, now), now))
  const pct = report.checksDue ? `${Math.round((report.checksOnTime / report.checksDue) * 100)}%` : '–'
  const median = report.medianAckMinutes === null ? '–' : `${Math.max(1, Math.round(report.medianAckMinutes))} min`
  const tryDemo = () => {
    continueAsGuest()
    setTimeout(() => void runDemo(), 50)
  }

  return (
    <div className="min-h-screen bg-paper" data-testid="landing">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-paper focus:px-4 focus:py-2">Skip to content</a>
      <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-5 py-3">
          <span className="flex items-center gap-2.5">
            <Logo />
            <span className="text-[1.35rem] font-bold tracking-tight">Janam</span>
          </span>
          <nav className="hidden gap-6 text-[15px] font-medium text-ink-2 md:flex" aria-label="Page">
            <a className="hover:text-ink" href="#how">How it works</a>
            <a className="hover:text-ink" href="#hospitals">For hospitals</a>
          </nav>
          <div className="ml-auto flex gap-2">
            <button type="button" className="btn btn-secondary hidden sm:inline-flex" onClick={() => setAuth('signin')} data-testid="nav-signin">Sign in</button>
            <button type="button" className="btn btn-primary" onClick={() => setAuth('signup')}>Create account</button>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-12 pb-16 lg:min-h-[calc(100vh-4.5rem)] lg:grid-cols-[1.05fr_1fr] lg:py-10">
          <div className="hero-enter">
            <h1 className="text-[2.6rem] font-bold leading-[1.08] sm:text-[3.4rem]">The voice partograph for India’s labour rooms</h1>
            <p className="mt-5 max-w-[34rem] text-[1.15rem] leading-relaxed text-ink-2">
              Nurses say the reading out loud. Janam charts the labour, asks for what was missed, and makes sure the doctor hears about every danger sign.
            </p>
            <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
              <Fact>All 22 Indian languages, mixed with English</Fact>
              <Fact>WHO partograph, alert and action lines</Fact>
              <Fact>No typing, made for gloved hands</Fact>
              <Fact>Doctor alerts and a signed shift report</Fact>
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <button type="button" className="btn btn-primary !min-h-12 !px-6 !text-[17px]" onClick={() => setAuth('signin')} data-testid="hero-signin">Sign in to your ward</button>
              <button type="button" className="btn btn-secondary !min-h-12 !px-6 !text-[17px]" onClick={tryDemo} data-testid="try-demo">Try the demo shift</button>
            </div>
            <p className="mt-3 text-[14px] text-ink-2">The demo needs no account, no microphone and no keys.</p>
          </div>

          <div className="hero-enter relative rounded-[30px] bg-brand-tint p-4 sm:p-5" aria-label="Janam ward screen" style={{ animationDelay: '120ms' }}>
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="text-[15px] font-semibold">2 women in labour</span>
              <span className="chip bg-crit text-white"><StatusIcon status="red" className="size-4" />1 needs review</span>
            </div>
            <div className="pointer-events-none grid gap-3 [&_a]:!transform-none" aria-hidden>
              {patients.map((p) => (
                <BedCard key={p.id} p={p} now={now} />
              ))}
            </div>
            <div className="card mt-3 flex items-center gap-3 !rounded-[22px] p-3" aria-hidden>
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand text-brand-ink">
                <svg viewBox="0 0 24 24" className="size-6"><rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor" /><path d="M5 11.5a7 7 0 0014 0M12 18.5V22" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" /></svg>
              </span>
              <span className="min-w-0 text-[14px]">
                <span className="block truncate text-ink-2">“Bed 2, paanch centimetre, dhadkan 150”</span>
                <span className="block truncate font-semibold text-crit">अलर्ट, बेड 2: crossed the action line।</span>
              </span>
            </div>
          </div>
        </section>

        <section id="how" className="bg-brand text-brand-ink">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className="max-w-[30rem] text-[2.2rem] font-bold leading-tight">How a reading becomes a chart, a question and an alert</h2>
            <ol className="mt-10 grid gap-5 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="rounded-[24px] bg-paper p-5 text-ink">
                  <span className="num grid size-9 place-items-center rounded-full bg-brand-tint text-[16px] font-bold text-brand">{i + 1}</span>
                  <h3 className="mt-4 text-[1.25rem] font-semibold">{s.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{s.body}</p>
                  <div className="mt-4">{s.ui}</div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="hospitals" className="mx-auto max-w-6xl px-5 py-20">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <h2 className="text-[2.2rem] font-bold leading-tight">Built for a whole hospital, not one phone</h2>
              <p className="mt-4 max-w-[30rem] text-[1.05rem] leading-relaxed text-ink-2">
                One nurse often watches three women at once. In a district hospital there are many nurses, many phones and one doctor on call. Janam keeps them on the same page.
              </p>
              <div className="card mt-8 grid grid-cols-2 gap-2 !rounded-[24px] bg-brand-tint p-3" aria-label="Shift report summary">
                {[
                  [String(report.women), 'women on the board'],
                  [pct, 'checks on schedule'],
                  [median, 'median time to acknowledge'],
                  [String(report.openNow), 'alerts still open'],
                ].map(([v, l]) => (
                  <div key={l} className="rounded-2xl bg-paper px-4 py-3">
                    <div className="num text-[1.6rem] font-semibold text-brand">{v}</div>
                    <div className="text-[14px] text-ink-2">{l}</div>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[13px] text-ink-2">Live from Janam’s 200-bed test ward (sample data).</p>
            </div>
            <ul className="grid gap-x-8 gap-y-7 sm:grid-cols-2">
              {HOSPITAL.map(([t, b]) => (
                <li key={t} className="border-t-2 border-brand pt-4">
                  <h3 className="text-[1.1rem] font-semibold">{t}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{b}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="px-5 pb-20">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 rounded-[32px] bg-brand px-8 py-12 text-brand-ink md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-[2rem] font-bold leading-tight">Bring Janam to your labour room</h2>
              <p className="mt-2 max-w-[34rem] text-[1.05rem] opacity-90">Create an account for your ward, or watch a sample night shift first.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn !min-h-12 bg-paper !px-6 text-brand" onClick={() => setAuth('signup')}>Create your account</button>
              <button type="button" className="btn !min-h-12 border !border-brand-ink/50 !px-6 text-brand-ink" onClick={tryDemo}>Try the demo shift</button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-[14px] text-ink-2 md:flex-row md:items-end md:justify-between">
          <div className="space-y-3">
            <img src="./brand/janam-logo.png" alt="Janam maternal care" width={128} height={118} className="h-24 w-auto" />
            <p>Documentation and alert aid. Clinical decisions remain with the care provider.</p>
          </div>
          <p>
            Built hands-free with Wispr Flow for India Runs on Voice.{' '}
            <a className="font-semibold text-brand underline" href="https://github.com/PriyankTyagii/janam">Source on GitHub</a>
          </p>
        </div>
      </footer>

      {auth && <AuthDialog mode={auth} onClose={() => setAuth(null)} onSwitch={setAuth} />}
    </div>
  )
}
