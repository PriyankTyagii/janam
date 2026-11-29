import { PartographChart, ReadingsTable, VitalsCharts } from '../components/Charts'
import { clockTime } from '../hooks'
import { clock } from '../lib/clock'
import { evaluateAlerts } from '../lib/alerts'
import { useWard } from '../store/ward'

/** Print-friendly partograph (A4 landscape). Uses the browser's Print / Save as PDF. */
export function PrintView({ id }: { id: string }) {
  const ward = useWard()
  const p = ward.patients.find((x) => x.id === id)
  if (!p) return <p>Chart not found.</p>
  const now = p.delivery?.at ?? clock.now()
  const d = p.delivery
  return (
    <div className="print-sheet light-sheet rounded-2xl bg-white p-6 text-[#10302d]" data-testid="print-view" style={{ colorScheme: 'light' }}>
      <div className="no-print mb-4 flex gap-3">
        <a href={`#/bed/${p.id}`} className="rounded-lg border-2 border-[#cfdfd9] px-4 py-2 font-bold">Back</a>
        <button type="button" onClick={() => window.print()} className="rounded-lg bg-[#2f6fdb] px-5 py-2 font-bold text-white">
          Print or save as PDF
        </button>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#10302d] pb-3">
        <div>
          <h1 className="text-[1.8rem] font-extrabold">Partograph, Bed {p.bed}</h1>
          <p className="text-[15px]">
            Admitted {new Date(p.admittedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
            {d ? `. Delivered ${d.timeLabel ?? clockTime(d.at)}${d.sex ? `, baby ${d.sex}` : ''}${d.criedAtBirth === true ? ', cried at birth' : d.criedAtBirth === false ? ', did not cry at birth' : ''}.` : '. In labour.'}
          </p>
        </div>
        <div className="text-right text-[14px]">
          <p>Name: ______________________</p>
          <p className="mt-2">Reg. no: ____________ Gravida/Para: ______</p>
        </div>
      </header>
      <section className="mt-3">
        <PartographChart p={p} now={now} height={300} light />
      </section>
      {evaluateAlerts(p).length > 0 && (
        <p className="mt-1 text-[14px] font-bold text-[#c4232a]">Alerts at close: {evaluateAlerts(p).map((a) => a.message).join('; ')}</p>
      )}
      <section className="mt-3 [&_section]:break-inside-avoid">
        <VitalsCharts p={p} now={now} light />
      </section>
      <section className="mt-4 break-before-page">
        <h2 className="mb-2 text-[1.1rem] font-bold">Readings</h2>
        <ReadingsTable p={p} />
      </section>
      <footer className="mt-4 flex justify-between border-t border-[#cfdfd9] pt-2 text-[13px]">
        <span>Recorded by voice with Janam. Documentation and alert aid. Clinical decisions remain with the care provider.</span>
        <span>Signature: ______________</span>
      </footer>
    </div>
  )
}
