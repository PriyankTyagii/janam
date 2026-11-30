import { LANGUAGES } from '../config/languages'
import { exitDemo, runDemo } from '../demo/demo'
import type { Route } from '../hooks'
import { clock } from '../lib/clock'
import { updateSettings, useSettings } from '../store/settings'
import { useUI } from '../store/ui'
import { openAlerts, useWard } from '../store/ward'
import type { LangCode } from '../types'

/** The Janam mark: mother and baby, a voice wave and an alert bell. */
export function Logo({ className = 'size-10' }: { className?: string }) {
  return <img src="./brand/janam-mark.png" alt="" width={40} height={40} className={`${className} shrink-0 rounded-xl bg-white object-contain`} />
}

function Tabs({ route, className = '' }: { route: Route; className?: string }) {
  const ward = useWard()
  const open = openAlerts(ward)
  const red = open.some((a) => a.severity === 'red')
  const tab = (name: string, href: string, active: boolean, badge = 0) => (
    <a
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-10 flex-1 shrink-0 items-center justify-center whitespace-nowrap rounded-full px-2 text-[14px] font-semibold transition-colors sm:px-3.5 sm:text-[15px] ${
        active ? 'bg-paper text-ink shadow-[0_2px_8px_-3px_rgba(36,31,107,0.35)]' : 'text-ink-2 hover:text-ink'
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
    <nav aria-label="Views" className={`flex overflow-x-auto rounded-full bg-raised p-1 [scrollbar-width:none] ${className}`}>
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
    <header className="no-print sticky top-0 z-20 px-3 pt-3">
      <div className="mx-auto flex max-w-5xl items-center gap-3 rounded-full border border-line/70 bg-paper/85 py-1.5 pr-1.5 pl-2 shadow-[0_10px_40px_-16px_rgba(36,31,107,0.35)] backdrop-blur-xl">
        <a href="#/" className="flex items-center gap-2 pr-1" aria-label="Janam, ward">
          <Logo />
          <span className="hidden text-[1.3rem] font-bold tracking-tight min-[350px]:inline">Janam</span>
        </a>
        <Tabs route={route} className="mx-auto hidden w-[34rem] lg:flex" />
        <div className="ml-auto flex items-center gap-2">
          <label className="sr-only" htmlFor="lang">Reply language</label>
          <select
            id="lang"
            value={s.lang}
            onChange={(e) => updateSettings({ lang: e.target.value as LangCode })}
            className="h-11 w-[7.5rem] min-w-0 rounded-full border border-line bg-paper px-3 text-[15px] font-semibold text-ink sm:w-auto sm:max-w-[9.5rem] sm:px-4"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
          <button type="button" onClick={onSettings} className="btn btn-secondary size-11 !rounded-full !px-0" aria-label="Settings">
            <svg viewBox="0 0 24 24" className="size-5" aria-hidden><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><circle cx="16" cy="7" r="2.3" stroke="currentColor" strokeWidth="2" fill="none" /><circle cx="10" cy="17" r="2.3" stroke="currentColor" strokeWidth="2" fill="none" /></svg>
          </button>
        </div>
      </div>
      <div className="mx-auto mt-2 max-w-5xl lg:hidden">
        <Tabs route={route} className="border border-line/70 bg-paper/85 shadow-[0_8px_30px_-16px_rgba(36,31,107,0.35)] backdrop-blur-xl" />
      </div>
      {ui.demo.running && ui.demo.note && (
        <div className="mx-auto mt-2 max-w-5xl overflow-hidden rounded-[20px] bg-brand text-brand-ink shadow-[0_10px_30px_-14px_rgba(36,31,107,0.6)]" aria-live="polite" data-testid="demo-caption">
          <div className="flex items-start gap-3 px-4 py-3">
            <span className="num mt-0.5 shrink-0 rounded-full bg-brand-ink/15 px-2.5 py-0.5 text-[13px] font-semibold">
              {ui.demo.step}/{ui.demo.total}
            </span>
            <p className="text-[16px] font-medium leading-snug">{ui.demo.note}</p>
          </div>
        </div>
      )}
      {inDemo && (
        <div className="mx-auto mt-2 max-w-5xl rounded-[20px] border border-line/70 bg-brand-tint/95 backdrop-blur-xl">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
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
