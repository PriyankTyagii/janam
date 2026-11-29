import { useEffect, useRef, useState } from 'react'
import { processTranscript, syncWakeWord } from '../engine/voice'
import { useNow } from '../hooks'
import { referralText, whatsappLink } from '../lib/summary'
import { updateSettings, useSettings } from '../store/settings'
import { patchUI, useUI } from '../store/ui'
import { clearWard, useWard, wardMode } from '../store/ward'

function Sheet({ title, onClose, children, testid }: { title: string; onClose: () => void; children: React.ReactNode; testid?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="no-print fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={testid}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border-2 border-line bg-paper p-6 shadow-2xl outline-none sm:rounded-3xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-[1.6rem] font-extrabold tracking-tight">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-lg border-2 border-line px-3 py-1.5 text-[16px] font-bold">
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function ReferralSheet() {
  const ui = useUI()
  const ward = useWard()
  const now = useNow(5000)
  const [copied, setCopied] = useState(false)
  const p = ward.patients.find((x) => x.id === ui.referralFor)
  if (!p) return null
  const text = referralText(p, now)
  const close = () => patchUI({ referralFor: null })
  return (
    <Sheet title={`Send referral for Bed ${p.bed}`} onClose={close} testid="referral-sheet">
      <p className="rounded-xl border-2 border-crit bg-crit-tint p-4 text-[17px] leading-relaxed" data-testid="referral-text">{text}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <a
          href={whatsappLink(text)}
          target="_blank"
          rel="noreferrer"
          data-testid="whatsapp-link"
          className="rounded-xl bg-[#1f9d55] px-5 py-3 text-[18px] font-bold text-white"
        >
          Share on WhatsApp
        </a>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(text).then(() => setCopied(true))
          }}
          className="rounded-xl border-2 border-line px-5 py-3 text-[18px] font-bold"
        >
          {copied ? 'Copied' : 'Copy text'}
        </button>
        <a href={`#/bed/${p.id}`} onClick={close} className="rounded-xl border-2 border-line px-5 py-3 text-[18px] font-bold">
          Open partograph
        </a>
      </div>
      <p className="mt-4 text-[15px] text-ink-2">Check the summary before sending. WhatsApp opens with the text filled in; choose the doctor or FRU contact there.</p>
    </Sheet>
  )
}

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const s = useSettings()
  const [cmd, setCmd] = useState('')
  const field = 'mt-1 h-12 w-full rounded-lg border-2 border-line bg-bg px-3 text-[17px] text-ink'
  return (
    <Sheet title="Settings" onClose={onClose}>
      <div className="space-y-5 text-[17px]">
        <label className="flex items-center justify-between gap-4">
          <span>
            <span className="block font-bold">Wake word “Janam”</span>
            <span className="text-[15px] text-ink-2">Listens continuously in Chrome and Edge. The mic button always works.</span>
          </span>
          <input
            type="checkbox"
            className="size-7 accent-[var(--data)]"
            checked={s.wakeWord}
            onChange={(e) => {
              updateSettings({ wakeWord: e.target.checked })
              setTimeout(syncWakeWord)
            }}
          />
        </label>

        <div>
          <label className="font-bold" htmlFor="sarvam">Sarvam API key</label>
          <p className="text-[15px] text-ink-2">Speech-to-text (saaras:v3) and voice replies (Bulbul). Without it, the browser's own speech is used.</p>
          <input id="sarvam" type="password" autoComplete="off" className={field} value={s.sarvamKey} onChange={(e) => updateSettings({ sarvamKey: e.target.value.trim() })} onBlur={() => syncWakeWord()} />
        </div>
        <div>
          <label className="font-bold" htmlFor="llm">Groq or xAI Grok API key</label>
          <p className="text-[15px] text-ink-2">Turns speech into chart fields. Without it, the on-device rule parser is used.</p>
          <input id="llm" type="password" autoComplete="off" className={field} value={s.llmKey} onChange={(e) => updateSettings({ llmKey: e.target.value.trim() })} />
        </div>
        <p className="text-[15px] text-ink-2">Keys are stored only in this browser. Do not use this on a shared device.</p>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!cmd.trim()) return
            onClose()
            void processTranscript(cmd.trim())
            setCmd('')
          }}
        >
          <label className="font-bold" htmlFor="cmd">Type a command instead (for testing)</label>
          <div className="mt-1 flex gap-2">
            <input id="cmd" data-testid="typed-command" className={field} placeholder="Bed 3, chhe centimetre, dhadkan 140" value={cmd} onChange={(e) => setCmd(e.target.value)} />
            <button type="submit" className="mt-1 rounded-lg bg-data px-4 font-bold text-bg">Send</button>
          </div>
        </form>

        {wardMode() === 'live' && (
          <button
            type="button"
            className="rounded-lg border-2 border-crit px-4 py-2 font-bold text-crit"
            onClick={() => {
              if (confirm('Clear all beds from this device? This cannot be undone.')) {
                clearWard()
                onClose()
              }
            }}
          >
            Clear ward data
          </button>
        )}
      </div>
    </Sheet>
  )
}
