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
        <h1 className="text-[1.8rem] font-bold">Shift handover</h1>
        <button type="button" onClick={() => void respond({ say: text, kind: 'info' })} className="btn btn-primary">
          Read handover aloud
        </button>
      </div>
      <p className="max-w-[68ch] rounded-[22px] bg-brand-tint p-5 text-[1.1rem] leading-relaxed" data-testid="handover-text">
        {text}
      </p>
      <ul className="grid gap-3 md:grid-cols-2">
        {active.map((p) => (
          <li key={p.id} className={`card overflow-hidden ${evaluateAlerts(p).some((a) => a.severity === 'red') ? '!border-crit' : ''}`}>
            <a href={`#/bed/${p.id}`} className="block p-4 hover:bg-raised">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[1.3rem] font-bold">Bed {p.bed}</span>
                <StatusChip status={patientStatus(p)} />
              </div>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{readBed(p, now).replace(/^Bed \d+, /, '')}</p>
            </a>
          </li>
        ))}
      </ul>
      <p className="text-[15px] text-ink-2">Say “Janam, handover” to hear this at the end of a shift.</p>
    </div>
  )
}
