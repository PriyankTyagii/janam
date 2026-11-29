import { LANGUAGES } from '../config/languages'
import { exitDemo, runDemo } from '../demo/demo'
import type { Route } from '../hooks'
import { clock } from '../lib/clock'
import { updateSettings, useSettings } from '../store/settings'
import { useUI } from '../store/ui'
import type { LangCode } from '../types'

export function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-9" aria-hidden>
      <rect width="32" height="32" rx="9" fill="var(--paper)" stroke="var(--line)" />
      <path d="M6 25 L26 7" stroke="var(--watch-line)" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M6 25 C 12 22, 15 14, 26 11" stroke="var(--ink)" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="26" cy="11" r="3" fill="var(--ink)" />
    </svg>
  )
}

export function Header({ route, onSettings }: { route: Route; onSettings: () => void }) {
  const s = useSettings()
  const ui = useUI()
  const inDemo = clock.isVirtual
  const tab = (name: string, href: string, active: boolean) => (
    <a
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`rounded-lg px-3 py-2 text-[17px] font-bold ${active ? 'bg-raised text-ink' : 'text-ink-2 hover:text-ink'}`}
    >
      {name}
    </a>
  )
  return (
    <header className="no-print sticky top-0 z-20 border-b border-line bg-bg/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
        <a href="#/" className="flex items-center gap-2" aria-label="Janam home">
          <Logo />
          <span className="text-[1.6rem] font-extrabold tracking-tight">Janam</span>
        </a>
        <nav className="flex items-center gap-1" aria-label="Views">
          {tab('Ward', '#/', route.name === 'ward' || route.name === 'bed')}
          {tab('Handover', '#/handover', route.name === 'handover')}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {inDemo ? (
            <>
              {!ui.demo.running && (
                <button type="button" onClick={() => void runDemo()} className="hidden whitespace-nowrap rounded-lg border-2 border-line px-3 py-2 text-[16px] font-bold hover:border-data sm:inline-block">
                  Replay
                </button>
              )}
              <button type="button" data-testid="exit-demo" onClick={exitDemo} className="whitespace-nowrap rounded-lg bg-ink px-3 py-2 text-[16px] font-bold text-bg">
                Exit demo
              </button>
            </>
          ) : (
            <button type="button" data-testid="run-demo" onClick={() => void runDemo()} className="whitespace-nowrap rounded-lg bg-data px-3 py-2 text-[16px] font-bold text-bg">
              Run demo
            </button>
          )}
          <label className="sr-only" htmlFor="lang">Reply language</label>
          <select
            id="lang"
            value={s.lang}
            onChange={(e) => updateSettings({ lang: e.target.value as LangCode })}
            className="h-11 rounded-lg border-2 border-line bg-paper px-2 text-[17px] font-bold text-ink"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => updateSettings({ theme: s.theme === 'dark' ? 'light' : 'dark' })}
            className="grid size-11 place-items-center rounded-lg border-2 border-line bg-paper"
            aria-label={s.theme === 'dark' ? 'Switch to day mode' : 'Switch to night mode'}
          >
            {s.theme === 'dark' ? (
              <svg viewBox="0 0 24 24" className="size-6" aria-hidden><circle cx="12" cy="12" r="4.5" fill="currentColor" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" className="size-6" aria-hidden><path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z" fill="currentColor" /></svg>
            )}
          </button>
          <button type="button" onClick={onSettings} className="grid size-11 place-items-center rounded-lg border-2 border-line bg-paper" aria-label="Settings">
            <svg viewBox="0 0 24 24" className="size-6" aria-hidden><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><circle cx="16" cy="7" r="2.3" stroke="currentColor" strokeWidth="2" fill="none" /><circle cx="10" cy="17" r="2.3" stroke="currentColor" strokeWidth="2" fill="none" /></svg>
          </button>
        </div>
      </div>
      {inDemo && (
        <div className="border-t border-line bg-raised">
          <p className="mx-auto max-w-5xl px-4 py-1.5 text-[15px] text-ink-2">
            Demo ward with sample data. Time runs fast: 1 hour = 10 seconds. Your real ward data is untouched.
          </p>
        </div>
      )}
    </header>
  )
}
