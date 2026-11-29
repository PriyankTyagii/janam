import { useEffect, useState } from 'react'
import { clock } from './lib/clock'
import { useSettings } from './store/settings'

/** Re-render on an interval and return the app clock's "now". */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => clock.now())
  useEffect(() => {
    const id = setInterval(() => setNow(clock.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

export type Route =
  | { name: 'ward' }
  | { name: 'bed'; id: string }
  | { name: 'handover' }
  | { name: 'alerts' }
  | { name: 'report' }
  | { name: 'board' }
  | { name: 'print'; id: string }

function parse(hash: string): Route {
  const m = hash.match(/^#\/(bed|print)\/([\w-]+)/)
  if (m) return { name: m[1] as 'bed' | 'print', id: m[2] }
  if (hash.startsWith('#/handover')) return { name: 'handover' }
  if (hash.startsWith('#/alerts')) return { name: 'alerts' }
  if (hash.startsWith('#/report')) return { name: 'report' }
  if (hash.startsWith('#/board')) return { name: 'board' }
  return { name: 'ward' }
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parse(location.hash))
  useEffect(() => {
    const on = () => {
      setRoute(parse(location.hash))
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export interface ThemeColors {
  ink: string
  ink2: string
  line: string
  grid: string
  data: string
  ok: string
  watch: string
  watchLine: string
  crit: string
  paper: string
}

const VARS: Record<keyof ThemeColors, string> = {
  ink: '--ink', ink2: '--ink-2', line: '--line', grid: '--grid', data: '--data', ok: '--ok',
  watch: '--watch', watchLine: '--watch-line', crit: '--crit', paper: '--paper',
}

function read(): ThemeColors {
  const cs = getComputedStyle(document.documentElement)
  const out = {} as ThemeColors
  for (const k of Object.keys(VARS) as (keyof ThemeColors)[]) out[k] = cs.getPropertyValue(VARS[k]).trim()
  return out
}

/** Resolved CSS colour tokens for SVG/Recharts, refreshed on theme change. */
export function useThemeColors(forceLight = false): ThemeColors {
  const { theme } = useSettings()
  const [c, setC] = useState(read)
  useEffect(() => {
    // read after the class on <html> has been applied
    const id = requestAnimationFrame(() => setC(read()))
    return () => cancelAnimationFrame(id)
  }, [theme])
  if (forceLight) {
    return {
      ink: '#12292b', ink2: '#586d6e', line: '#e0e8e6', grid: '#edf2f1', data: '#0a7c86', ok: '#16794a',
      watch: '#9a5800', watchLine: '#e3961a', crit: '#c42a1f', paper: '#ffffff',
    }
  }
  return c
}

export function ago(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60_000))
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h} h ${r} min ago` : `${h} h ago`
}

export function clockTime(t: number): string {
  return new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
}
