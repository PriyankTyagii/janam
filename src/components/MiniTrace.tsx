import { useThemeColors } from '../hooks'
import { activeStart, hoursSince, lineEnds } from '../lib/partograph'
import { CLINICAL_RULES as R } from '../config/clinicalRules'
import type { Patient } from '../types'

/** A thumbnail partograph: dilation trace against the alert and action lines. */
export function MiniTrace({ p, now }: { p: Patient; now: number }) {
  const c = useThemeColors()
  const W = 148
  const Hh = 96
  const start = activeStart(p)
  const origin = start?.t0 ?? p.admittedAt
  const pts = p.readings
    .filter((r) => r.cervical_dilation_cm != null)
    .map((r) => ({ h: hoursSince(origin, r.time), d: r.cervical_dilation_cm! }))
  const nowH = hoursSince(origin, now)
  const span = Math.max(12, Math.ceil(Math.max(nowH, ...pts.map((x) => x.h), 0) + 1))
  const x = (h: number) => (Math.max(0, h) / span) * W
  const y = (d: number) => Hh - (d / 10) * Hh

  const ends = start ? lineEnds(start) : null
  return (
    <svg viewBox={`-2 -2 ${W + 4} ${Hh + 4}`} className="h-24 w-[min(9.5rem,34vw)] shrink-0" role="img" aria-label={`Dilation trace, ${pts.length} examinations`}>
      {[0, 2, 4, 6, 8, 10].map((d) => (
        <line key={d} x1={0} x2={W} y1={y(d)} y2={y(d)} stroke={c.line} strokeWidth={d === 0 || d === 10 ? 1 : 0.6} />
      ))}
      {start && ends && (
        <>
          <line x1={x(0)} y1={y(start.d0)} x2={x(ends.alertEnd)} y2={y(10)} stroke={c.watchLine} strokeWidth={2} strokeLinecap="round" />
          <line x1={x(R.actionLineOffsetHours)} y1={y(start.d0)} x2={x(ends.actionEnd)} y2={y(10)} stroke={c.crit} strokeWidth={2} strokeLinecap="round" />
        </>
      )}
      <line x1={x(nowH)} x2={x(nowH)} y1={0} y2={Hh} stroke={c.ink2} strokeWidth={1} strokeDasharray="2 3" />
      {pts.length > 1 && (
        <polyline points={pts.map((q) => `${x(q.h)},${y(q.d)}`).join(' ')} fill="none" stroke={c.ink} strokeWidth={2} strokeLinejoin="round" />
      )}
      {pts.map((q, i) => (
        <g key={i} transform={`translate(${x(q.h)},${y(q.d)})`}>
          <path d="M-4,-4L4,4M4,-4L-4,4" stroke={c.paper} strokeWidth={5} strokeLinecap="round" />
          <path d="M-4,-4L4,4M4,-4L-4,4" stroke={c.ink} strokeWidth={2.2} strokeLinecap="round" />
        </g>
      ))}
    </svg>
  )
}
