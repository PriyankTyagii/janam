import { respond } from '../engine/voice'
import { useNow } from '../hooks'
import { evaluateAlerts, patientStatus } from '../lib/alerts'
import { readBed, handoverText } from '../lib/summary'
import { useWard } from '../store/ward'
import { StatusChip } from '../components/StatusChip'

export function HandoverView() {
  const ward = useWard()
  const now = useNow(5000)
  const text = handoverText(ward.patients, now)
  const active = ward.patients.filter((p) => p.status === 'active').sort((a, b) => a.bed - b.bed)
  return (
    <div className="space-y-5" data-testid="handover-view">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[2rem] font-extrabold tracking-tight">Shift handover</h1>
        <button type="button" onClick={() => void respond({ say: text, kind: 'info' })} className="rounded-xl bg-data px-5 py-3 text-[18px] font-bold text-bg">
          Read aloud
        </button>
      </div>
      <p className="max-w-[68ch] rounded-2xl border-2 border-line bg-paper p-5 text-[1.25rem] leading-relaxed" data-testid="handover-text">
        {text}
      </p>
      <ul className="grid gap-3 md:grid-cols-2">
        {active.map((p) => (
          <li key={p.id} className={`rounded-2xl border-2 bg-paper p-4 ${evaluateAlerts(p).some((a) => a.severity === 'red') ? 'border-crit' : 'border-line'}`}>
            <a href={`#/bed/${p.id}`} className="block">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[1.4rem] font-extrabold">Bed {p.bed}</span>
                <StatusChip status={patientStatus(p)} />
              </div>
              <p className="mt-2 text-[17px] leading-relaxed text-ink-2">{readBed(p, now).replace(/^Bed \d+, /, '')}</p>
            </a>
          </li>
        ))}
      </ul>
      <p className="text-[15px] text-ink-2">Say “Janam, handover” to hear this at the end of a shift.</p>
    </div>
  )
}
