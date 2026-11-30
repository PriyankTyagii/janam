import { cancelListening, captureCommand } from '../engine/voice'
import { webSpeechSupported, sarvamAvailable } from '../services/stt'
import { useUI, type Phase } from '../store/ui'

const STATUS: Record<Phase, string> = {
  idle: 'Tap the mic and speak',
  wake: 'Say “Janam” to start',
  listening: 'Listening…',
  processing: 'Writing it down…',
  speaking: 'Speaking',
}

function MicGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-8" aria-hidden>
      <rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor" />
      <path d="M5 11.5a7 7 0 0014 0M12 18.5V22M8.5 22h7" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  )
}

function Bars() {
  return (
    <span className="flex h-8 items-center gap-1" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="speak-bar block h-7 w-1.5 rounded-full bg-current" style={{ animationDelay: `${i * 0.12}s` }} />
      ))}
    </span>
  )
}

export function VoiceDock() {
  const ui = useUI()
  const { phase } = ui
  const voiceAvailable = webSpeechSupported() || sarvamAvailable()
  const listening = phase === 'listening'
  const demo = ui.demo.running

  const replyTone =
    ui.replyKind === 'alert' ? 'text-crit' : ui.replyKind === 'ask' || ui.replyKind === 'error' ? 'text-watch' : 'text-ink'

  return (
    <div className="no-print fixed inset-x-0 bottom-0 z-30 bg-bg/95 px-3 pt-2 pb-2 backdrop-blur-md" style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}>
      <div className="card mx-auto flex max-w-3xl items-center gap-4 !rounded-[26px] p-3 pr-5">
        <button
          type="button"
          data-testid="mic-button"
          onClick={() => (listening ? cancelListening() : void captureCommand())}
          disabled={demo || !voiceAvailable}
          aria-label={listening ? 'Stop listening' : 'Speak a command'}
          className={`grid size-[4.25rem] shrink-0 place-items-center rounded-full transition-transform active:scale-95 disabled:opacity-40 ${
            listening ? 'listening-ring bg-brand text-brand-ink' : phase === 'speaking' || phase === 'processing' ? 'bg-brand-tint text-brand' : 'bg-brand text-brand-ink hover:-translate-y-0.5'
          }`}
        >
          {phase === 'speaking' ? <Bars /> : <MicGlyph />}
        </button>

        <div className="min-w-0 flex-1" aria-live="polite">
          <div className="flex items-center gap-2 text-[14px] text-ink-2">
            <span className={`inline-block size-2 rounded-full ${phase === 'wake' ? 'bg-ok' : phase === 'idle' ? 'bg-ink-2/40' : 'bg-brand'}`} aria-hidden />
            <span data-testid="voice-status">
              {demo ? `Demo, step ${ui.demo.step} of ${ui.demo.total}` : voiceAvailable ? STATUS[phase] : 'Voice needs Chrome, Edge or a Sarvam key'}
            </span>
          </div>
          {ui.heard && (
            <p dir="auto" className="truncate text-[15px] text-ink-2" data-testid="heard">
              <span className="sr-only">Heard: </span>“{ui.heard}”
            </p>
          )}
          {ui.reply ? (
            <p dir="auto" className={`line-clamp-2 text-[1.05rem] font-semibold leading-snug ${replyTone}`} data-testid="reply">
              {ui.reply}
            </p>
          ) : (
            !ui.heard && (
              <p className="text-[15px] text-ink">
                Try “Bed 2, chhe centimetre, dhadkan 140”
                <span className="block text-[13px] text-ink-2">Bed 2: cervix open 6 cm, baby’s heart rate 140</span>
              </p>
            )
          )}
          {ui.micError && <p className="text-[14px] font-semibold text-watch">{ui.micError}</p>}
        </div>
      </div>
      <p className="mx-auto mt-1.5 max-w-3xl text-center text-[12px] text-ink-2" data-testid="disclaimer">
        Documentation and alert aid. Clinical decisions remain with the care provider.
      </p>
    </div>
  )
}
