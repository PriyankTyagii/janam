import { useState } from 'react'
import { AuthDialog } from '../components/AuthDialog'
import { BedCard } from '../components/BedCard'
import { Logo } from '../components/Header'
import { StatusIcon } from '../components/StatusChip'
import { runDemo } from '../demo/demo'
import { LANGUAGES } from '../config/languages'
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

const ICON = 'size-6'
const HOSPITAL: [string, string, React.ReactNode][] = [
  ['Alerts that need a reply', 'Every alert stays open until a nurse says “dekh liya”. Unanswered ones are repeated aloud and escalated.',
    <svg key="1" viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 004 0" /></svg>],
  ['Push to the on-call doctor', 'The doctor’s phone buzzes for every alert, again if no one acknowledges it in 10 minutes, and when it is handled.',
    <svg key="2" viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2M3.5 9v6M20.5 9v6" /></svg>],
  ['One board for many phones', 'Each nurse charts her own beds. The station board shows the whole ward live, for the nurses’ station or the doctor.',
    <svg key="3" viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8M12 17v4M7 9h4M7 12.5h7" /></svg>],
  ['Comfortable at 200 beds', 'Filter to the beds that need review, find any bed by number, or just say “Read bed 150”.',
    <svg key="4" viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 18V8M3 14h18v4M21 14v-2.5A2.5 2.5 0 0018.5 9H11v5" /><circle cx="7" cy="11" r="2" /></svg>],
  ['A shift report you can sign', 'Checks done on schedule, every alert with who acknowledged it and how fast, and every sentence Janam heard.',
    <svg key="5" viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2.5H7a2 2 0 00-2 2v15a2 2 0 002 2h10a2 2 0 002-2V7.5z" /><path d="M14 2.5v5h5M9 13l2 2 4-4" /></svg>],
  ['Works on the phone itself', 'Charting, alerts and the partograph are worked out on the device. Speech services and doctor alerts use the network when it is there.',
    <svg key="6" viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z" /><path d="M9 12l2 2 4-4" /></svg>],
]

function Badge({ n, className = '' }: { n: number; className?: string }) {
  return (
    <span aria-hidden className={`absolute z-10 grid size-8 place-items-center rounded-full bg-brand text-[15px] font-bold text-brand-ink shadow-[0_6px_16px_-6px_rgba(36,31,107,0.6)] ring-4 ring-paper ${className}`}>
      {n}
    </span>
  )
}

export function Landing() {
  const [auth, setAuth] = useState<null | 'signin' | 'signup'>(null)
  const [now] = useState(() => Date.now())
  const patients = samplePatients(now)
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

        <section aria-label="Janam in numbers" className="mx-auto max-w-6xl px-5 pb-20">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[28px] bg-line ring-1 ring-line md:grid-cols-4">
            {[
              ['22', 'Indian languages understood, mixed with English'],
              ['0', 'keystrokes: made for gloved hands'],
              ['200', 'beds on one ward, tested without a stutter'],
              ['Seconds', 'for an alert to reach the doctor’s phone'],
            ].map(([v, l]) => (
              <div key={l} className="bg-paper px-5 py-5 sm:px-6 sm:py-6">
                <dt className="sr-only">{l}</dt>
                <dd className="num text-[1.8rem] font-bold leading-none text-brand sm:text-[2.2rem]">{v}</dd>
                <dd className="mt-2 text-[14px] leading-snug text-ink-2">{l}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="ward" className="scroll-mt-24 bg-[linear-gradient(180deg,transparent,#f1effb_18%,#f1effb_82%,transparent)] py-20">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 lg:grid-cols-[0.85fr_1.15fr]">
            <div>
              <h2 className="text-[2.3rem] font-bold leading-tight">The ward screen, as the nurse sees it</h2>
              <p className="mt-4 max-w-[30rem] text-[1.08rem] leading-relaxed text-ink-2">
                Every woman in labour on one screen, worked out from what the nurse said. No forms, no menus.
              </p>
              <ol className="mt-8 space-y-6">
                {[
                  ['The bed in danger rises to the top', 'Red means review now, amber means watch closely. The reason is written on the card.'],
                  ['A live partograph on every card', 'Each exam is plotted against the WHO alert and action lines, so slow labour shows at a glance.'],
                  ['What is due next', 'Janam tracks the WHO schedule and names the check that is overdue, then asks for it aloud.'],
                ].map(([t, b], k) => (
                  <li key={t} className="flex gap-4">
                    <span className="num grid size-8 shrink-0 place-items-center rounded-full bg-brand text-[15px] font-bold text-brand-ink">{k + 1}</span>
                    <span>
                      <span className="block text-[1.08rem] font-semibold">{t}</span>
                      <span className="mt-1 block text-[15px] leading-relaxed text-ink-2">{b}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="relative -mx-2 rounded-[32px] bg-paper p-2.5 shadow-[0_30px_80px_-40px_rgba(36,31,107,0.45)] ring-1 ring-line sm:mx-0 sm:p-5" aria-label="Janam ward screen">
              <div className="mb-3 flex items-center justify-between px-1">
                <span className="text-[15px] font-semibold">2 women in labour</span>
                <span className="chip bg-crit text-white"><StatusIcon status="red" className="size-4" />1 needs review</span>
              </div>
              <div className="pointer-events-none grid gap-3 [&_a]:!transform-none" aria-hidden>
                {patients.map((p, k) => (
                  <div key={p.id} className="relative">
                    {k === 0 && <Badge n={1} className="-top-3 -left-3" />}
                    {k === 0 && <Badge n={2} className="top-[4.5rem] -right-3" />}
                    {k === 1 && <Badge n={3} className="-bottom-3 left-[9rem]" />}
                    <BedCard p={p} now={now} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-20">
          <div className="max-w-[40rem]">
            <h2 className="text-[2.3rem] font-bold leading-tight">From one sentence to a safer birth</h2>
            <p className="mt-4 text-[1.08rem] leading-relaxed text-ink-2">What happens in the few seconds after a nurse speaks.</p>
          </div>
          <ol className="relative mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
            <span aria-hidden className="absolute top-5 right-[16%] left-[16%] hidden h-0.5 bg-[linear-gradient(90deg,#8b5cf6,#ec4899)] opacity-40 md:block" />
            {STEPS.map((st, k) => (
              <li key={st.title} className="relative flex flex-col items-start md:items-center md:text-center">
                <span className="num relative grid size-10 place-items-center rounded-full bg-paper text-[16px] font-bold text-brand ring-2 ring-[#8b5cf6]">{k + 1}</span>
                <h3 className="mt-5 text-[1.25rem] font-semibold">{st.title}</h3>
                <p className="mt-2 max-w-[22rem] text-[15px] leading-relaxed text-ink-2">{st.body}</p>
                <div className="mt-5 w-full max-w-[22rem] text-left md:[&>div]:justify-center">{st.ui}</div>
              </li>
            ))}
          </ol>
        </section>

        <section id="languages" aria-labelledby="lang-title" className="mx-auto max-w-6xl px-5 py-20">
          <div className="rounded-[32px] bg-[radial-gradient(70%_120%_at_0%_0%,#efeaff,transparent_60%),radial-gradient(60%_120%_at_100%_100%,#fdeef6,transparent_60%)] p-8 ring-1 ring-line sm:p-12">
            <h2 id="lang-title" className="text-[2.3rem] font-bold leading-tight">Speaks the way India speaks</h2>
            <p className="mt-4 max-w-[40rem] text-[1.08rem] leading-relaxed text-ink-2">
              Nurses mix their own language with English medical words: “dhadkan 140, BP 120 by 80”. Janam understands all 22 scheduled languages that way, reads number words and local digits, and replies in the nurse’s language.
            </p>
            <ul className="mt-8 flex flex-wrap gap-2.5" aria-label="Languages">
              {LANGUAGES.map((l) => (
                <li key={l.code} lang={l.code} className="rounded-full bg-paper px-4 py-2 text-[16px] font-semibold text-ink shadow-[0_1px_0_rgba(36,31,107,0.06)] ring-1 ring-line">
                  <bdi>{l.label}</bdi>
                  {l.label !== l.english && <span className="ml-2 text-[13px] font-medium text-ink-2">{l.english}</span>}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-[13px] text-ink-2">Spoken replies in Manipuri and Santali are being translated; recognition works today.</p>
          </div>
        </section>

        <section id="hospitals" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-20">
          <div className="max-w-[40rem]">
            <h2 className="text-[2.3rem] font-bold leading-tight">Built for a whole hospital, not one phone</h2>
            <p className="mt-4 text-[1.08rem] leading-relaxed text-ink-2">
              One nurse often watches three women at once. A district hospital has many nurses, many phones and one doctor on call. Janam keeps them on the same page.
            </p>
          </div>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {HOSPITAL.map(([t, b, icon]) => (
              <li key={t} className="rounded-[24px] bg-paper p-6 ring-1 ring-line transition-shadow hover:shadow-[0_18px_40px_-24px_rgba(36,31,107,0.4)]">
                <span className="grid size-12 place-items-center rounded-2xl bg-brand-tint text-[#5b4bdb]">{icon}</span>
                <h3 className="mt-4 text-[1.12rem] font-semibold">{t}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{b}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="px-5 pb-20">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-[linear-gradient(135deg,#241f6b_0%,#3b2f9e_55%,#6d3fc0_100%)] px-8 py-14 text-white sm:px-12">
            <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-80 rounded-full bg-[#ec4899]/25 blur-3xl" />
            <div className="relative flex flex-col items-start gap-8 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-col items-start gap-5 sm:flex-row">
                <Logo className="size-14" />
                <div>
                  <h2 className="text-[2rem] font-bold leading-tight">Bring Janam to your labour room</h2>
                  <p className="mt-2 max-w-[32rem] text-[1.05rem] text-white/80">Create an account for your ward, or watch a sample night shift first. No microphone needed.</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button type="button" className="btn !min-h-12 !rounded-full bg-white !px-7 text-brand hover:bg-white/90" onClick={() => setAuth('signup')}>Create your account</button>
                <button type="button" className="btn !min-h-12 !rounded-full border !border-white/40 !px-7 text-white hover:bg-white/10" onClick={tryDemo}>Try the demo shift</button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 text-[14px] text-ink-2 md:grid-cols-[1.4fr_1fr_1fr]">
          <div className="space-y-3">
            <img src="./brand/janam-logo.png" alt="Janam maternal care" width={128} height={118} className="h-20 w-auto" />
            <p className="max-w-[26rem]">Documentation and alert aid. Clinical decisions remain with the care provider.</p>
          </div>
          <nav aria-label="Product" className="flex flex-col gap-2">
            <span className="font-semibold text-ink">Product</span>
            <a className="hover:text-ink" href="#ward">The ward screen</a>
            <a className="hover:text-ink" href="#how">How it works</a>
            <a className="hover:text-ink" href="#languages">Languages</a>
            <a className="hover:text-ink" href="#hospitals">For hospitals</a>
          </nav>
          <nav aria-label="Project" className="flex flex-col gap-2">
            <span className="font-semibold text-ink">Project</span>
            <button type="button" className="text-left hover:text-ink" onClick={tryDemo}>Try the demo shift</button>
            <a className="hover:text-ink" href="https://github.com/PriyankTyagii/janam">Source on GitHub</a>
            <span>Built hands-free with Wispr Flow for India Runs on Voice.</span>
          </nav>
        </div>
      </footer>

      {auth && <AuthDialog mode={auth} onClose={() => setAuth(null)} onSwitch={setAuth} />}
    </div>
  )
}
