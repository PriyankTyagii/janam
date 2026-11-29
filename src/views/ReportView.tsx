import { StatusIcon } from '../components/StatusChip'
import { clockTime, useNow } from '../hooks'
import { buildReport, reportCsv } from '../lib/report'
import { fmtNum } from '../lib/summary'
import { useSettings } from '../store/settings'
import { useWard } from '../store/ward'

function pct(a: number, b: number): string {
  return b ? `${Math.round((a / b) * 100)}%` : '–'
}

function Tile({ value, label, tone = '' }: { value: string; label: string; tone?: string }) {
  return (
    <div className="rounded-2xl bg-paper px-4 py-3">
      <div className={`num text-[1.6rem] font-semibold leading-tight ${tone}`}>{value}</div>
      <div className="text-[14px] text-ink-2">{label}</div>
    </div>
  )
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

export function ReportView() {
  const ward = useWard()
  const s = useSettings()
  const now = useNow(10_000)
  const r = buildReport(ward, now)
  const mins = (m: number | null) => (m === null ? '–' : m < 1 ? '<1 min' : `${fmtNum(Math.round(m * 10) / 10)} min`)
  const compliance = pct(r.checksOnTime, r.checksDue)
  const day = new Date(now).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <div className="print-sheet space-y-5" data-testid="report-view">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[1.8rem] font-bold">Shift report</h1>
          <p className="text-[15px] text-ink-2">
            {day}, {clockTime(r.from)} to {clockTime(r.to)}. Nurses: {r.nurses.length ? r.nurses.join(', ') : s.nurseName || 'not set (add your name in Settings)'}
          </p>
        </div>
        <div className="no-print flex gap-2">
          <button type="button" className="btn btn-secondary" onClick={() => download(`janam-shift-${new Date(now).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.csv`, reportCsv(r))} data-testid="report-csv">
            Download CSV
          </button>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            Print or save as PDF
          </button>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-2 rounded-[28px] bg-brand-tint p-3 sm:grid-cols-4">
        <Tile value={String(r.women)} label={`women cared for, ${r.delivered} delivered`} />
        <Tile value={String(r.readings)} label="entries recorded by voice" />
        <Tile value={compliance} label="checks on schedule" tone={r.checksDue && r.checksOnTime / r.checksDue < 0.8 ? 'text-watch' : 'text-ok'} />
        <Tile value={`${r.acknowledged}/${r.alerts.length}`} label={`alerts acknowledged, median ${mins(r.medianAckMinutes)}`} tone={r.openNow ? 'text-crit' : ''} />
      </section>

      <section className="card overflow-x-auto">
        <h2 className="px-4 pt-4 text-[1.1rem] font-semibold">Observations on schedule, by bed</h2>
        <table className="mt-2 w-full min-w-[560px] text-left text-[15px]" data-testid="compliance-table">
          <thead className="border-b border-line text-ink-2">
            <tr>
              <th className="px-4 py-2 font-semibold">Bed</th>
              <th className="px-4 py-2 font-semibold">Status</th>
              <th className="px-4 py-2 font-semibold">Entries</th>
              {r.beds[0]?.compliance.map((c) => (
                <th key={c.field} className="px-4 py-2 font-semibold first-letter:uppercase">{c.label} on time</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.beds.map((b) => (
              <tr key={b.patient.id} className="border-b border-line/60 last:border-0">
                <td className="px-4 py-2 font-semibold">{b.patient.bed}</td>
                <td className="px-4 py-2 text-ink-2">{b.patient.status === 'delivered' ? `Delivered ${b.patient.delivery?.timeLabel ?? ''}` : 'In labour'}</td>
                <td className="num px-4 py-2">{b.readings}</td>
                {b.compliance.map((c) => (
                  <td key={c.field} className={`num px-4 py-2 ${c.due && c.onTime < c.due ? 'font-semibold text-watch' : ''}`}>
                    {c.onTime}/{c.due} {c.due ? `(${pct(c.onTime, c.due)})` : ''}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!r.beds.length && <p className="px-4 pb-4 text-ink-2">No women on the chart this shift.</p>}
      </section>

      <section className="card overflow-x-auto">
        <h2 className="px-4 pt-4 text-[1.1rem] font-semibold">Alerts and response</h2>
        <table className="mt-2 w-full min-w-[680px] text-left text-[15px]" data-testid="alert-table">
          <thead className="border-b border-line text-ink-2">
            <tr>
              {['Raised', 'Bed', 'Alert', 'Doctor notified', 'Acknowledged', 'By', 'Response'].map((h) => (
                <th key={h} className="px-4 py-2 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.alerts.map((a) => (
              <tr key={a.id} className="border-b border-line/60 last:border-0">
                <td className="num px-4 py-2">{clockTime(a.raisedAt)}</td>
                <td className="px-4 py-2 font-semibold">{a.bed}</td>
                <td className={`min-w-[15rem] px-4 py-2 ${a.severity === 'red' ? 'text-crit' : 'text-watch'}`}>
                  <span className="inline-flex items-center gap-1.5">
                    <StatusIcon status={a.severity === 'red' ? 'red' : 'amber'} className="size-4" />
                    <span className="first-letter:uppercase">{a.message}</span>
                  </span>
                </td>
                <td className="num px-4 py-2">{a.notified.length ? `${a.notified.length}×` : 'No'}</td>
                <td className="num px-4 py-2">
                  {a.ackAt ? (
                    clockTime(a.ackAt)
                  ) : a.retractedAt ? (
                    <span className="text-ink-2">Retracted (entry undone)</span>
                  ) : r.beds.find((b) => b.patient.id === a.patientId)?.patient.status !== 'active' ? (
                    <span className="text-ink-2">Closed at delivery</span>
                  ) : (
                    <span className="font-semibold text-crit">Open</span>
                  )}
                </td>
                <td className="px-4 py-2">{a.ackBy ?? '–'}</td>
                <td className="num px-4 py-2">{a.ackAt ? mins((a.ackAt - a.raisedAt) / 60_000) : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!r.alerts.length && <p className="px-4 pb-4 text-ink-2">No alerts this shift.</p>}
      </section>

      <section className="card overflow-x-auto">
        <h2 className="px-4 pt-4 text-[1.1rem] font-semibold">Audit trail</h2>
        <p className="px-4 text-[14px] text-ink-2">Every entry with the time, the nurse, and exactly what Janam heard.</p>
        <table className="mt-2 w-full min-w-[680px] text-left text-[15px]">
          <thead className="border-b border-line text-ink-2">
            <tr>
              {['Time', 'Bed', 'Nurse', 'Heard'].map((h) => (
                <th key={h} className="px-4 py-2 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.beds
              .flatMap((b) => b.patient.readings.filter((x) => x.time >= r.from).map((x) => ({ x, bed: b.patient.bed })))
              .sort((a, b) => b.x.time - a.x.time)
              .map(({ x, bed }) => (
                <tr key={x.id} className="border-b border-line/60 last:border-0">
                  <td className="num px-4 py-2">{clockTime(x.time)}</td>
                  <td className="px-4 py-2 font-semibold">{bed}</td>
                  <td className="px-4 py-2">{x.by ?? '–'}</td>
                  <td className="px-4 py-2 text-ink-2">{x.transcript ? `“${x.transcript}”` : 'Imported'}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>

      <p className="text-[13px] text-ink-2">Generated by Janam from voice entries. Documentation and alert aid. Clinical decisions remain with the care provider.</p>
    </div>
  )
}
