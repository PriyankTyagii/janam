import {
  Bar, BarChart, CartesianGrid, ComposedChart, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis,
} from 'recharts'
import { CLINICAL_RULES as R } from '../config/clinicalRules'
import { clockTime, useThemeColors, type ThemeColors } from '../hooks'
import { activeStart, hoursSince, lineEnds } from '../lib/partograph'
import type { Patient, Reading } from '../types'

export interface ChartFrame {
  origin: number
  domain: [number, number]
  ticks: number[]
  nowH: number
}

export function chartFrame(p: Patient, now: number): ChartFrame {
  const start = activeStart(p)
  const origin = start?.t0 ?? p.admittedAt
  const endT = p.status === 'active' ? now : (p.delivery?.at ?? now)
  const hs = [...p.readings.map((r) => hoursSince(origin, r.time)), hoursSince(origin, endT)]
  const lo = Math.floor(Math.min(0, ...hs))
  const hi = Math.max(12, Math.ceil(Math.max(...hs) + 0.5))
  const ticks: number[] = []
  for (let h = lo; h <= hi; h++) ticks.push(h)
  return { origin, domain: [lo, hi], ticks, nowH: hoursSince(origin, endT) }
}

function tooltipStyle(c: ThemeColors) {
  return {
    contentStyle: { background: c.paper, border: `1px solid ${c.line}`, borderRadius: 10, color: c.ink, fontSize: 15 },
    labelStyle: { color: c.ink2 },
    itemStyle: { color: c.ink },
  }
}

function rows(p: Patient, f: ChartFrame) {
  return p.readings.map((r: Reading) => ({
    h: Math.round(hoursSince(f.origin, r.time) * 100) / 100,
    time: clockTime(r.time),
    dil: r.cervical_dilation_cm,
    fhr: r.fhr_bpm,
    ctx: r.contractions_per_10min,
    pulse: r.maternal_pulse,
    bp: r.bp_systolic != null && r.bp_diastolic != null ? [r.bp_diastolic, r.bp_systolic] : null,
    temp: r.temperature_c,
  }))
}

const hourLabel = (h: number) => `${h} h`

function XMark(props: { cx?: number; cy?: number; fill?: string; stroke?: string }) {
  const { cx = 0, cy = 0, stroke } = props
  return (
    <g transform={`translate(${cx},${cy})`}>
      <path d="M-7,-7L7,7M7,-7L-7,7" stroke="var(--paper)" strokeWidth={7} strokeLinecap="round" />
      <path d="M-7,-7L7,7M7,-7L-7,7" stroke={stroke} strokeWidth={3} strokeLinecap="round" />
    </g>
  )
}

/** Main partograph: cervical dilation vs hours, with alert and action lines. */
export function PartographChart({ p, now, height = 340, light = false }: { p: Patient; now: number; height?: number; light?: boolean }) {
  const c = useThemeColors(light)
  const f = chartFrame(p, now)
  const start = activeStart(p)
  const ends = start ? lineEnds(start) : null
  const data = rows(p, f).filter((r) => r.dil != null)
  const tt = tooltipStyle(c)
  return (
    <figure data-testid="partograph-chart" aria-label="Cervical dilation partograph">
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} margin={{ top: 16, right: 24, bottom: 8, left: -8 }}>
          <CartesianGrid stroke={c.grid} vertical horizontal />
          <XAxis dataKey="h" type="number" domain={f.domain} ticks={f.ticks} tickFormatter={hourLabel} stroke={c.line} tickLine={false} allowDataOverflow />
          <YAxis type="number" domain={[0, 10]} ticks={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]} stroke={c.line} tickLine={false} width={44} tickFormatter={(v) => `${v}`} />
          {start && ends && (
            <>
              <ReferenceLine
                segment={[{ x: 0, y: start.d0 }, { x: ends.alertEnd, y: 10 }]}
                stroke={c.watchLine}
                strokeWidth={2.5}
                ifOverflow="extendDomain"
                label={{ value: 'Alert line', position: 'insideTopLeft', fill: c.watch, fontSize: 14, fontWeight: 700 }}
              />
              <ReferenceLine
                segment={[{ x: R.actionLineOffsetHours, y: start.d0 }, { x: ends.actionEnd, y: 10 }]}
                stroke={c.crit}
                strokeWidth={2.5}
                ifOverflow="extendDomain"
                label={{ value: 'Action line', position: 'insideBottomRight', fill: c.crit, fontSize: 14, fontWeight: 700 }}
              />
            </>
          )}
          <ReferenceLine x={Math.round(f.nowH * 100) / 100} stroke={c.ink2} strokeDasharray="3 4" label={{ value: 'Now', position: 'top', fill: c.ink2, fontSize: 13 }} />
          <Tooltip {...tt} formatter={(v) => [`${v} cm`, 'Dilation']} labelFormatter={(h) => `${h} h`} cursor={{ stroke: c.ink2, strokeDasharray: '2 3' }} />
          <Line dataKey="dil" type="linear" stroke={c.ink} strokeWidth={2} dot={false} activeDot={false} isAnimationActive={false} />
          <Scatter dataKey="dil" fill={c.ink} stroke={c.ink} shape={<XMark />} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
      <figcaption className="sr-only">Dilation in centimetres against hours since active labour began.</figcaption>
    </figure>
  )
}

function Small({ title, children, testid }: { title: string; children: React.ReactNode; testid?: string }) {
  return (
    <section className="rounded-xl border border-line bg-paper p-3" data-testid={testid}>
      <h3 className="mb-1 pl-1 text-[17px] font-bold">{title}</h3>
      {children}
    </section>
  )
}

/** Small multiples sharing the partograph's time axis. */
export function VitalsCharts({ p, now, light = false }: { p: Patient; now: number; light?: boolean }) {
  const c = useThemeColors(light)
  const f = chartFrame(p, now)
  const data = rows(p, f)
  const tt = tooltipStyle(c)
  const H = 130
  const margin = { top: 8, right: 16, bottom: 0, left: -12 }
  const x = <XAxis dataKey="h" type="number" domain={f.domain} ticks={f.ticks.filter((t) => t % 2 === 0)} tickFormatter={hourLabel} stroke={c.line} tickLine={false} allowDataOverflow />
  const grid = <CartesianGrid stroke={c.grid} vertical={false} />
  const lineProps = { type: 'linear' as const, stroke: c.data, strokeWidth: 2, dot: { r: 4, fill: c.data, stroke: c.paper, strokeWidth: 2 }, connectNulls: true, isAnimationActive: false }
  const label = (h: unknown) => `${h} h`
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Small title="Fetal heart rate (bpm)" testid="chart-fhr">
        <ResponsiveContainer width="100%" height={H}>
          <LineChart data={data.filter((d) => d.fhr != null)} margin={margin}>
            {grid}
            {x}
            <YAxis domain={[80, 200]} ticks={[80, 110, 160, 200]} stroke={c.line} tickLine={false} width={44} />
            <ReferenceArea y1={R.fhrLow} y2={R.fhrHigh} fill={c.ok} fillOpacity={0.1} />
            <Tooltip {...tt} formatter={(v) => [`${v} bpm`, 'FHR']} labelFormatter={label} />
            <Line dataKey="fhr" {...lineProps} />
          </LineChart>
        </ResponsiveContainer>
      </Small>
      <Small title="Contractions per 10 min" testid="chart-ctx">
        <ResponsiveContainer width="100%" height={H}>
          <BarChart data={data.filter((d) => d.ctx != null)} margin={margin}>
            {grid}
            {x}
            <YAxis domain={[0, 6]} ticks={[0, 2, 4, 5, 6]} stroke={c.line} tickLine={false} width={44} allowDecimals={false} />
            <ReferenceLine y={R.maxContractionsPer10Min} stroke={c.crit} strokeDasharray="4 4" />
            <Tooltip {...tt} formatter={(v) => [v, 'Contractions']} labelFormatter={label} cursor={{ fill: c.grid }} />
            <Bar dataKey="ctx" fill={c.data} barSize={12} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </Small>
      <Small title="Maternal pulse (bpm)" testid="chart-pulse">
        <ResponsiveContainer width="100%" height={H}>
          <LineChart data={data.filter((d) => d.pulse != null)} margin={margin}>
            {grid}
            {x}
            <YAxis domain={[40, 160]} ticks={[60, 100, 140]} stroke={c.line} tickLine={false} width={44} />
            <Tooltip {...tt} formatter={(v) => [`${v} bpm`, 'Pulse']} labelFormatter={label} />
            <Line dataKey="pulse" {...lineProps} />
          </LineChart>
        </ResponsiveContainer>
      </Small>
      <Small title="Blood pressure (mmHg)" testid="chart-bp">
        <ResponsiveContainer width="100%" height={H}>
          <BarChart data={data.filter((d) => d.bp != null)} margin={margin}>
            {grid}
            {x}
            <YAxis domain={[40, 200]} ticks={[60, 90, 140, 180]} stroke={c.line} tickLine={false} width={44} />
            <ReferenceLine y={R.bpSystolicHigh} stroke={c.crit} strokeDasharray="4 4" />
            <ReferenceLine y={R.bpDiastolicHigh} stroke={c.crit} strokeDasharray="4 4" strokeOpacity={0.6} />
            <Tooltip {...tt} formatter={(v) => [Array.isArray(v) ? `${v[1]}/${v[0]}` : String(v), 'BP']} labelFormatter={label} cursor={{ fill: c.grid }} />
            <Bar dataKey="bp" fill={c.data} barSize={10} radius={4} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </Small>
      <Small title="Temperature (°C)" testid="chart-temp">
        <ResponsiveContainer width="100%" height={H}>
          <LineChart data={data.filter((d) => d.temp != null)} margin={margin}>
            {grid}
            {x}
            <YAxis domain={[35, 40]} ticks={[36, 37.5, 39]} stroke={c.line} tickLine={false} width={44} />
            <ReferenceLine y={R.tempHighC} stroke={c.crit} strokeDasharray="4 4" />
            <Tooltip {...tt} formatter={(v) => [`${v} °C`, 'Temp']} labelFormatter={label} />
            <Line dataKey="temp" {...lineProps} />
          </LineChart>
        </ResponsiveContainer>
      </Small>
    </div>
  )
}

/** Table view of every reading: the accessible, printable record. */
export function ReadingsTable({ p }: { p: Patient }) {
  const cell = (v: unknown, low: boolean) => (
    <td className={`num px-3 py-2 ${low ? 'low-conf' : ''}`}>{v === null || v === undefined || v === '' ? <span className="text-ink-2/60">–</span> : String(v)}</td>
  )
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-paper">
      <table className="w-full min-w-[720px] text-left text-[16px]">
        <thead className="border-b border-line text-ink-2">
          <tr>
            {['Time', 'Dilation (cm)', 'FHR', 'Contractions/10 min', 'Duration (s)', 'Pulse', 'BP', 'Temp (°C)', 'Liquor', 'Note'].map((h) => (
              <th key={h} className="px-3 py-2 font-bold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...p.readings].reverse().map((r) => {
            const lc = (k: Reading['lowConfidence'][number]) => r.lowConfidence.includes(k)
            return (
              <tr key={r.id} className="border-b border-line/60 last:border-0" title={r.transcript ? `Heard: ${r.transcript}` : undefined}>
                <td className="num px-3 py-2 font-bold">{clockTime(r.time)}</td>
                {cell(r.cervical_dilation_cm, lc('cervical_dilation_cm'))}
                {cell(r.fhr_bpm, lc('fhr_bpm'))}
                {cell(r.contractions_per_10min, lc('contractions_per_10min'))}
                {cell(r.contraction_duration_sec, lc('contraction_duration_sec'))}
                {cell(r.maternal_pulse, lc('maternal_pulse'))}
                {cell(r.bp_systolic != null ? `${r.bp_systolic}/${r.bp_diastolic ?? '?'}` : null, lc('bp_systolic'))}
                {cell(r.temperature_c, lc('temperature_c'))}
                {cell(r.liquor, lc('liquor'))}
                {cell(r.notes, false)}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
