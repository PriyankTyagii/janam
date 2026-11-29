import { BedCard } from '../components/BedCard'
import { runDemo } from '../demo/demo'
import { clockTime, useNow } from '../hooks'
import { patientStatus } from '../lib/alerts'
import { useUI } from '../store/ui'
import { useWard } from '../store/ward'

export function WardView() {
  const ward = useWard()
  const ui = useUI()
  const now = useNow(1000)
  const active = ward.patients.filter((p) => p.status === 'active')
  const order = { red: 0, amber: 1, green: 2, closed: 3 }
  active.sort((a, b) => order[patientStatus(a)] - order[patientStatus(b)] || a.bed - b.bed)
  const delivered = ward.patients.filter((p) => p.status === 'delivered').sort((a, b) => (b.delivery?.at ?? 0) - (a.delivery?.at ?? 0))

  return (
    <div>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h1 className="text-[1.5rem] font-extrabold tracking-tight">
          {active.length ? `${active.length} ${active.length === 1 ? 'woman' : 'women'} in labour` : 'Labour ward'}
        </h1>
        <span className="num text-[17px] text-ink-2">{clockTime(now)}</span>
      </div>

      {active.length === 0 && (
        <div className="graph-paper rounded-2xl border-2 border-dashed border-line bg-paper p-6">
          <p className="text-[1.35rem] font-bold">No women on the chart yet.</p>
          <p className="mt-2 max-w-[60ch] text-[18px] text-ink-2">
            Say <span className="font-bold text-ink">“Janam, new patient Bed 1, active labour, four centimetre”</span>, or tap the mic and speak.
          </p>
          <button type="button" onClick={() => void runDemo()} className="mt-5 rounded-xl bg-data px-5 py-3 text-[18px] font-bold text-bg">
            Run the demo shift
          </button>
          <p className="mt-2 text-[15px] text-ink-2">Replays a sample labour in about a minute. No microphone or keys needed.</p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {active.map((p) => (
          <BedCard key={p.id} p={p} now={now} highlight={ui.lastUpdated === p.id} />
        ))}
      </div>

      {delivered.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-[1.2rem] font-bold text-ink-2">Delivered</h2>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-paper">
            {delivered.map((p) => (
              <li key={p.id}>
                <a href={`#/bed/${p.id}`} className="flex items-center justify-between gap-4 px-5 py-3">
                  <span className="text-[18px] font-bold">Bed {p.bed}</span>
                  <span className="text-[16px] text-ink-2">
                    {p.delivery?.timeLabel ?? clockTime(p.delivery?.at ?? p.admittedAt)}
                    {p.delivery?.sex ? `, baby ${p.delivery.sex}` : ''}
                  </span>
                  <span className="text-[16px] font-bold text-data">Print partograph</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
