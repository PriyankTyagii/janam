import { useEffect, useRef, useState } from 'react'
import { processTranscript, syncWakeWord } from '../engine/voice'
import { loadStressWard } from '../demo/stress'
import { signOutUser, useAuth } from '../services/auth'
import { newTopic, notifyTest, subscribeUrl } from '../services/notify'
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
    <div className="no-print fixed inset-0 z-40 flex items-end justify-center bg-[#0b1f21]/45 backdrop-blur-[2px] sm:items-center" onClick={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={testid}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] border border-line bg-paper p-6 shadow-2xl outline-none sm:rounded-[28px]"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-[1.45rem] font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="btn btn-secondary">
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
      <p className="rounded-2xl border border-crit/40 bg-crit-tint p-4 text-[16px] leading-relaxed" data-testid="referral-text">{text}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <a
          href={whatsappLink(text)}
          target="_blank"
          rel="noreferrer"
          data-testid="whatsapp-link"
          className="btn btn-whatsapp"
        >
          Share on WhatsApp
        </a>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(text).then(() => setCopied(true))
          }}
          className="btn btn-secondary"
        >
          {copied ? 'Copied' : 'Copy text'}
        </button>
        <a href={`#/bed/${p.id}`} onClick={close} className="btn btn-secondary">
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
  const field = 'field mt-1'
  return (
    <Sheet title="Settings" onClose={onClose}>
      <div className="space-y-5 text-[16px]">
        <Account onClose={onClose} />

        <label className="flex items-center justify-between gap-4">
          <span>
            <span className="block font-semibold">Wake word “Janam”</span>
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

        <label className="flex items-center justify-between gap-4">
          <span>
            <span className="block font-semibold">Night mode</span>
            <span className="text-[15px] text-ink-2">Darker screen for night shifts.</span>
          </span>
          <input
            type="checkbox"
            data-testid="night-mode"
            className="size-7 accent-[var(--data)]"
            checked={s.theme === 'dark'}
            onChange={(e) => updateSettings({ theme: e.target.checked ? 'dark' : 'light' })}
          />
        </label>

        <div>
          <label className="font-semibold" htmlFor="nurse">Nurse on duty</label>
          <p className="text-[15px] text-ink-2">Your name is stamped on every entry and acknowledgement, for the shift report.</p>
          <input id="nurse" data-testid="nurse-name" autoComplete="name" className={field} placeholder="Sister Meena" value={s.nurseName} onChange={(e) => updateSettings({ nurseName: e.target.value })} />
        </div>

        <DoctorAlerts />

        <div>
          <label className="font-semibold" htmlFor="sarvam">Sarvam API key</label>
          <p className="text-[15px] text-ink-2">Speech-to-text (saaras:v3) and voice replies (Bulbul). Without it, the browser's own speech is used.</p>
          <input id="sarvam" type="password" autoComplete="off" className={field} value={s.sarvamKey} onChange={(e) => updateSettings({ sarvamKey: e.target.value.trim() })} onBlur={() => syncWakeWord()} />
        </div>
        <div>
          <label className="font-semibold" htmlFor="llm">Groq or xAI Grok API key</label>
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
          <label className="font-semibold" htmlFor="cmd">Type a command instead (for testing)</label>
          <div className="mt-1 flex gap-2">
            <input id="cmd" data-testid="typed-command" className={field} placeholder="Bed 3, chhe centimetre, dhadkan 140" value={cmd} onChange={(e) => setCmd(e.target.value)} />
            <button type="submit" className="btn btn-primary mt-1">Send</button>
          </div>
        </form>

        <div>
          <span className="block font-semibold">200-bed test ward</span>
          <p className="text-[15px] text-ink-2">Fill the demo ward with 200 women in labour to see how Janam handles a big hospital. Your real ward is untouched.</p>
          <button type="button" data-testid="load-stress" className="btn btn-secondary mt-2" onClick={() => { loadStressWard(200); onClose() }}>
            Load 200-bed test ward
          </button>
        </div>

        {wardMode() === 'live' && (
          <button
            type="button"
            className="btn btn-secondary !border-crit/50 !text-crit"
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

/** On-call doctor push notifications (ntfy). */
function DoctorAlerts() {
  const s = useSettings()
  const [test, setTest] = useState<'idle' | 'sent' | 'failed'>('idle')
  const on = Boolean(s.notifyTopic)
  return (
    <section className="rounded-2xl bg-brand-tint p-4" data-testid="doctor-alerts">
      <label className="flex items-center justify-between gap-4">
        <span>
          <span className="block font-semibold">Notify the on-call doctor</span>
          <span className="text-[15px] text-ink-2">A push notification on their phone for every alert, and again if no one acknowledges it.</span>
        </span>
        <input
          type="checkbox"
          data-testid="doctor-alerts-toggle"
          className="size-7 accent-[var(--data)]"
          checked={on}
          onChange={(e) => updateSettings({ notifyTopic: e.target.checked ? s.notifyTopic || newTopic() : '' })}
        />
      </label>
      {on && (
        <div className="mt-3 space-y-3 text-[15px]">
          <label className="block">
            <span className="font-semibold">Ward code</span>
            <span className="block text-[14px] text-ink-2">Use the same code on every nurse’s phone and the station board so they share one ward.</span>
            <input className="field num mt-1" data-testid="ward-code" value={s.notifyTopic} onChange={(e) => updateSettings({ notifyTopic: e.target.value.trim().replace(/[^\w-]/g, '') })} />
          </label>
          <ol className="list-decimal space-y-1 pl-5 text-ink-2">
            <li>On the doctor’s phone, install the free <span className="font-semibold text-ink">ntfy</span> app.</li>
            <li>
              Subscribe to <span className="num font-semibold text-ink" data-testid="notify-topic">{s.notifyTopic}</span>, or open{' '}
              <a className="font-semibold text-brand underline" href={subscribeUrl()} target="_blank" rel="noreferrer">this link</a>.
            </li>
          </ol>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-secondary" onClick={() => void notifyTest().then((ok) => setTest(ok ? 'sent' : 'failed'))}>
              {test === 'sent' ? 'Test alert sent' : test === 'failed' ? 'Could not send: check the network' : 'Send a test alert'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => void navigator.clipboard?.writeText(subscribeUrl())}>
              Copy link
            </button>
          </div>
          <p className="text-[13px] text-ink-2">
            Only the bed number and the alert are sent, never a name. For real patients, host ntfy inside the hospital network and set its address here:
          </p>
          <input className="field" aria-label="Notification server" value={s.notifyServer} onChange={(e) => updateSettings({ notifyServer: e.target.value.trim() || 'https://ntfy.sh' })} />
        </div>
      )}
    </section>
  )
}

function Account({ onClose }: { onClose: () => void }) {
  const user = useAuth()
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-raised p-4" data-testid="account">
      <div className="min-w-0">
        <span className="block font-semibold">{user.status === 'guest' ? 'Guest' : user.name || 'Signed in'}</span>
        <span className="block truncate text-[14px] text-ink-2">{user.status === 'guest' ? 'Demo only. Create an account to keep your ward.' : user.email}</span>
      </div>
      <button type="button" className="btn btn-secondary" onClick={() => { onClose(); void signOutUser() }} data-testid="sign-out">
        {user.status === 'guest' ? 'Leave guest mode' : 'Sign out'}
      </button>
    </div>
  )
}
