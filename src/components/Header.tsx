import { LANGUAGES } from '../config/languages'
import { exitDemo, runDemo } from '../demo/demo'
import type { Route } from '../hooks'
import { clock } from '../lib/clock'
import { updateSettings, useSettings } from '../store/settings'
import { useUI } from '../store/ui'
import { openAlerts, useWard } from '../store/ward'
import type { LangCode } from '../types'

/** Mark: a labour-progress curve rising to a dot (the baby), over the alert line. */
export function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden>
      <rect width="32" height="32" rx="10" fill="var(--data)" />
      <path d="M7 24 L25 8" stroke="var(--brand-ink)" strokeOpacity=".35" strokeWidth="2" strokeLinecap="round" />
      <path d="M7 24 C 13 22, 16 15, 24 12" stroke="var(--brand-ink)" strokeWidth="2.8" fill="none" strokeLinecap="round" />
      <circle cx="24" cy="12" r="3.2" fill="var(--brand-ink)" />
    </svg>
  )
}

function Tabs({ route, className = '' }: { route: Route; className?: string }) {
  const ward = useWard()
  const open = openAlerts(ward)
  const red = open.some((a) => a.severity === 'red')
  const tab = (name: string, href: string, active: boolean, badge = 0) => (
    <a
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-10 flex-1 items-center justify-center rounded-[11px] px-2 text-[15px] font-semibold transition-colors ${
        active ? 'bg-paper text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
      }`}
    >
      {name}
      {badge > 0 && (
        <span data-testid="alert-badge" className={`num ml-1.5 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[12px] font-bold text-white ${red ? 'bg-crit' : 'bg-watch-line'}`}>
          {badge}
        </span>
      )}
    </a>
  )
  return (
    <nav aria-label="Views" className={`flex rounded-[14px] bg-raised p-1 ${className}`}>
      {tab('Ward', '#/', route.name === 'ward' || route.name === 'bed' || route.name === 'print')}
      {tab('Alerts', '#/alerts', route.name === 'alerts', open.length)}
      {tab('Handover', '#/handover', route.name === 'handover')}
      {tab('Board', '#/board', route.name === 'board')}
      {tab('Report', '#/report', route.name === 'report')}
    </nav>
  )
}

export function Header({ route, onSettings }: { route: Route; onSettings: () => void }) {
  const s = useSettings()
  const ui = useUI()
  const inDemo = clock.isVirtual
  return (
    <header className="no-print sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
        <a href="#/" className="flex items-center gap-2.5" aria-label="Janam, ward">
          <Logo />
          <span className="text-[1.35rem] font-bold tracking-tight">Janam</span>
        </a>
        <Tabs route={route} className="ml-4 hidden w-[34rem] lg:flex" />
        <div className="ml-auto flex items-center gap-2">
          <label className="sr-only" htmlFor="lang">Reply language</label>
          <select
            id="lang"
            value={s.lang}
            onChange={(e) => updateSettings({ lang: e.target.value as LangCode })}
            className="h-11 rounded-[12px] border border-line bg-paper px-3 text-[15px] font-semibold text-ink"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
          <button type="button" onClick={onSettings} className="btn btn-secondary size-11 !px-0" aria-label="Settings">
            <svg viewBox="0 0 24 24" className="size-5" aria-hidden><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><circle cx="16" cy="7" r="2.3" stroke="currentColor" strokeWidth="2" fill="none" /><circle cx="10" cy="17" r="2.3" stroke="currentColor" strokeWidth="2" fill="none" /></svg>
          </button>
        </div>
      </div>
      <div className="mx-auto max-w-5xl px-4 pb-3 lg:hidden">
        <Tabs route={route} />
      </div>
      {ui.demo.running && ui.demo.note && (
        <div className="border-t border-brand/20 bg-brand text-brand-ink" aria-live="polite" data-testid="demo-caption">
          <div className="mx-auto flex max-w-5xl items-start gap-3 px-4 py-3">
            <span className="num mt-0.5 shrink-0 rounded-full bg-brand-ink/15 px-2.5 py-0.5 text-[13px] font-semibold">
              {ui.demo.step}/{ui.demo.total}
            </span>
            <p className="text-[16px] font-medium leading-snug">{ui.demo.note}</p>
          </div>
        </div>
      )}
      {inDemo && (
        <div className="border-t border-line bg-brand-tint">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
            <p className="mr-auto text-[15px] text-ink">
              <span className="font-semibold">Demo ward.</span> Sample data{ui.demo.total ? ', 1 hour = 10 seconds' : ''}. Your real ward is untouched.
            </p>
            <div className="flex gap-2">
              {!ui.demo.running && (
                <button type="button" onClick={() => void runDemo()} className="btn btn-secondary !min-h-9 !py-1 text-[15px]">
                  Replay demo
                </button>
              )}
              <button type="button" data-testid="exit-demo" onClick={exitDemo} className="btn btn-primary !min-h-9 !py-1 text-[15px]">
                Exit demo
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
