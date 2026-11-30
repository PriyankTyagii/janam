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
      <header className="sticky top-3 z-30 px-3">
        <div className="mx-auto flex max-w-6xl items-center gap-3 rounded-full border border-white/70 bg-white/80 py-1.5 pr-1.5 pl-2 shadow-[0_10px_40px_-14px_rgba(36,31,107,0.35)] backdrop-blur-xl">
          <a href="#main" className="flex items-center gap-2 rounded-full pr-3" aria-label="Janam home">
            <Logo className="size-10" />
            <span className="text-[1.3rem] font-bold tracking-tight text-brand">Janam</span>
          </a>
          <nav className="mx-auto hidden items-center gap-1 rounded-full bg-raised p-1 text-[15px] font-medium md:flex" aria-label="Page">
            <a className="rounded-full px-4 py-2 text-ink-2 transition-colors hover:bg-paper hover:text-ink" href="#ward">The ward screen</a>
            <a className="rounded-full px-4 py-2 text-ink-2 transition-colors hover:bg-paper hover:text-ink" href="#how">How it works</a>
            <a className="rounded-full px-4 py-2 text-ink-2 transition-colors hover:bg-paper hover:text-ink" href="#hospitals">For hospitals</a>
          </nav>
          <div className="ml-auto flex items-center gap-1.5 md:ml-0">
            <button type="button" className="btn hidden !rounded-full !px-5 text-ink hover:bg-raised sm:inline-flex" onClick={() => setAuth('signin')} data-testid="nav-signin">Sign in</button>
            <button type="button" className="btn btn-primary !rounded-full !px-4 sm:!px-5" onClick={() => setAuth('signup')}>
              <span className="min-[380px]:hidden">Sign up</span>
              <span className="hidden min-[380px]:inline">Create account</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="relative -mt-16 overflow-hidden pt-16" aria-labelledby="hero-title">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_55%_at_80%_35%,#ece9ff_0%,transparent_70%),radial-gradient(40%_40%_at_10%_90%,#fdeef6_0%,transparent_70%)] [mask-image:linear-gradient(to_bottom,#000_65%,transparent)]" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-x-12 gap-y-8 px-5 pt-10 pb-16 lg:grid-cols-2 xl:grid-cols-[1.1fr_1fr] lg:pt-16 lg:pb-24">
            <div className="hero-enter lg:col-span-2">
              <h1 id="hero-title" className="text-[clamp(2.3rem,4.6vw,4.1rem)] font-bold leading-[1.06] tracking-[-0.03em] text-brand">
                <span className="block lg:whitespace-nowrap">Every labour charted by voice.</span>
                <span className="block bg-gradient-to-r from-[#8b5cf6] to-[#ec4899] bg-clip-text pb-1 text-transparent lg:whitespace-nowrap">Every danger caught in time.</span>
              </h1>
            </div>
            <div className="hero-enter">
              
              <p className="max-w-[33rem] text-[1.2rem] leading-relaxed text-ink-2">
                The hands-free voice assistant for nurses in India’s labour rooms. Say each reading in your own language; Janam charts the partograph, catches danger early and alerts the doctor.
              </p>
              <ul className="mt-8 grid max-w-[38rem] gap-3 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-line lg:grid-cols-1 lg:gap-3 lg:divide-x-0 xl:grid-cols-[auto_auto_auto] xl:justify-start xl:gap-0 xl:divide-x">
                {[
                  ['Voice charting', 'in 22 languages', <svg key="m" viewBox="0 0 24 24" className="size-6"><rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor" /><path d="M5 11.5a7 7 0 0014 0M12 18.5V22" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" /></svg>],
                  ['Early warnings', 'to the doctor', <svg key="s" viewBox="0 0 24 24" className="size-6"><path d="M12 2.5l8 3v6c0 4.8-3.3 8.6-8 10-4.7-1.4-8-5.2-8-10v-6z" fill="currentColor" /><path d="M12 8v7M8.5 11.5h7" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" /></svg>],
                  ['Safer births', 'mother and baby', <svg key="h" viewBox="0 0 24 24" className="size-6"><path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0112 7.4 4.3 4.3 0 0119.5 10c0 5.6-7.5 10-7.5 10z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" /></svg>],
                ].map(([a, b, icon], i) => (
                  <li key={String(a)} className={`flex items-center gap-3 ${i ? 'sm:pl-4 lg:pl-0 xl:pl-4' : ''} sm:pr-4 lg:pr-0 xl:pr-4`}>
                    <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-tint text-[#5b4bdb] sm:size-12">{icon}</span>
                    <span className="text-[15px] leading-tight text-ink xl:whitespace-nowrap"><span className="block font-semibold">{a}</span><span className="block text-ink-2">{b}</span></span>
                  </li>
                ))}
              </ul>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <button type="button" className="btn btn-primary !min-h-13 !rounded-full !px-7 !text-[17px]" onClick={tryDemo} data-testid="try-demo">
                  <svg viewBox="0 0 20 20" className="size-4" aria-hidden><path d="M6 4.5v11l9-5.5z" fill="currentColor" /></svg>
                  Try the demo shift
                </button>
                <button type="button" className="btn btn-secondary !min-h-13 !rounded-full !px-7 !text-[17px]" onClick={() => setAuth('signin')} data-testid="hero-signin">Sign in to your ward</button>
              </div>
              <p className="mt-4 text-[14px] text-ink-2">Built for PHC, CHC and district hospital labour rooms. The demo needs no account.</p>
            </div>

            <figure className="hero-enter relative mx-auto w-full max-w-[600px]" style={{ animationDelay: '120ms' }}>
              <div className="relative aspect-[912/851]">
                <img
                  src="./brand/hero-nurse.jpg"
                  alt="A nurse in a labour room speaking a reading aloud while a mother rests in bed behind her"
                  width={912}
                  height={851}
                  className="absolute inset-0 size-full object-cover"
                  fetchPriority="high"
                  style={{
                    // Fade every edge into the page so the photo has no frame.
                    maskImage:
                      'linear-gradient(to right, transparent 0%, #000 16%, #000 88%, transparent 100%), linear-gradient(to bottom, transparent 0%, #000 9%, #000 78%, transparent 100%)',
                    maskComposite: 'intersect',
                    WebkitMaskImage:
                      'linear-gradient(to right, transparent 0%, #000 16%, #000 88%, transparent 100%), linear-gradient(to bottom, transparent 0%, #000 9%, #000 78%, transparent 100%)',
                    WebkitMaskComposite: 'source-in',
                  }}
                />
                {/* Live cards over the photo: what the nurse said, and what Janam did about it. */}
                <div className="absolute top-[2.5%] left-[31%] flex h-[17.5%] w-[38%] items-center gap-[4%] rounded-[clamp(14px,1.8vw,24px)] bg-white px-[4.5%] shadow-[0_18px_40px_-18px_rgba(36,31,107,0.45),0_0_0_1px_rgba(36,31,107,0.06)]">
                  <span className="grid aspect-square w-[22%] shrink-0 place-items-center rounded-full bg-brand-tint text-[#5b4bdb]" aria-hidden>
                    <svg viewBox="0 0 24 24" className="w-[60%]"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
                  </span>
                  <span className="text-[clamp(11px,1.05vw,15px)] font-semibold leading-snug text-ink">“Bed 2, dhadkan 150”</span>
                </div>
                <div className="absolute top-[4.5%] left-[69.5%] flex h-[26%] w-[29.5%] flex-col items-center justify-center gap-[6%] rounded-[clamp(14px,1.8vw,24px)] bg-[#fff4f2] px-[4%] text-center shadow-[0_18px_40px_-18px_rgba(196,42,31,0.5),0_0_0_1px_rgba(196,42,31,0.12)]">
                  <svg viewBox="0 0 24 24" className="w-[26%] text-crit" aria-hidden><path d="M12 3L22 20H2z" fill="currentColor" /><path d="M12 9.5v5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" /><circle cx="12" cy="17.2" r="1.3" fill="#fff" /></svg>
                  <span className="text-[clamp(10px,1.25vw,16px)] font-bold leading-tight text-crit">Action line crossed</span>
                  <span className="hidden text-[clamp(9px,1vw,13px)] font-medium leading-tight text-ink-2 min-[480px]:block lg:hidden xl:block">Bed 2. Doctor notified.</span>
                </div>
              </div>
            </figure>
          </div>
        </section>

        <section id="ward" className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-20">
          <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <h2 className="text-[2.2rem] font-bold leading-tight">The ward screen, as the nurse sees it</h2>
              <p className="mt-4 max-w-[30rem] text-[1.05rem] leading-relaxed text-ink-2">
                Every bed on one screen: how far labour has progressed against the WHO alert and action lines, the baby’s heart rate, contractions and BP, and what is due next. The bed that needs attention rises to the top and turns red.
              </p>
              <ul className="mt-6 space-y-2.5">
                <Fact>All 22 Indian languages, mixed with English</Fact>
                <Fact>WHO partograph, alert and action lines</Fact>
                <Fact>No typing, made for gloved hands</Fact>
                <Fact>Doctor alerts and a signed shift report</Fact>
              </ul>
            </div>
            <div className="relative rounded-[30px] bg-brand-tint p-4 sm:p-5" aria-label="Janam ward screen">
              <div className="mb-3 flex items-center justify-between px-1">
                <span className="text-[15px] font-semibold">2 women in labour</span>
                <span className="chip bg-crit text-white"><StatusIcon status="red" className="size-4" />1 needs review</span>
              </div>
              <div className="pointer-events-none grid gap-3 [&_a]:!transform-none" aria-hidden>
                {patients.map((p) => (
                  <BedCard key={p.id} p={p} now={now} />
                ))}
              </div>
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
