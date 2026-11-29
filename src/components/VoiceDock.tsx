import { cancelListening, captureCommand } from '../engine/voice'
import { webSpeechSupported, sarvamAvailable } from '../services/stt'
import { useSettings } from '../store/settings'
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
    <svg viewBox="0 0 24 24" className="size-9" aria-hidden>
      <rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor" />
      <path d="M5 11.5a7 7 0 0014 0M12 18.5V22M8.5 22h7" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  )
}

function Bars() {
  return (
    <span className="flex h-9 items-center gap-1" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="speak-bar block h-8 w-1.5 rounded-full bg-current" style={{ animationDelay: `${i * 0.12}s` }} />
      ))}
    </span>
  )
}

export function VoiceDock() {
  const ui = useUI()
  const s = useSettings()
  const { phase } = ui
  const voiceAvailable = webSpeechSupported() || sarvamAvailable()
  const listening = phase === 'listening'
  const demo = ui.demo.running

  const replyTone =
    ui.replyKind === 'alert' ? 'text-crit' : ui.replyKind === 'ask' ? 'text-watch' : ui.replyKind === 'error' ? 'text-watch' : 'text-ink'

  return (
    <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 pt-3 pb-2">
        <button
          type="button"
          data-testid="mic-button"
          onClick={() => (listening ? cancelListening() : void captureCommand())}
          disabled={demo || !voiceAvailable}
          aria-label={listening ? 'Stop listening' : 'Speak a command'}
          className={`grid size-[4.75rem] shrink-0 place-items-center rounded-full border-4 transition-colors disabled:opacity-40 ${
            listening
              ? 'listening-ring border-data bg-data text-bg'
              : phase === 'speaking'
                ? 'border-data bg-paper text-data'
                : phase === 'processing'
                  ? 'border-data/60 bg-paper text-data'
                  : 'border-line bg-paper text-ink hover:border-data'
          }`}
        >
          {phase === 'speaking' ? <Bars /> : <MicGlyph />}
        </button>

        <div className="min-w-0 flex-1" aria-live="polite">
          <div className="flex items-center gap-2 text-[15px] text-ink-2">
            <span className={`inline-block size-2.5 rounded-full ${phase === 'wake' ? 'bg-ok' : phase === 'idle' ? 'bg-ink-2/50' : 'bg-data'}`} aria-hidden />
            <span data-testid="voice-status">
              {demo ? `Demo, step ${ui.demo.step} of ${ui.demo.total}` : voiceAvailable ? STATUS[phase] : 'Voice needs Chrome, Edge or a Sarvam key'}
            </span>
            {!demo && s.wakeWord && !webSpeechSupported() && voiceAvailable && <span>(wake word not supported here)</span>}
          </div>
          {ui.heard && (
            <p className="truncate text-[17px] text-ink-2" data-testid="heard">
              <span className="sr-only">Heard: </span>“{ui.heard}”
            </p>
          )}
          {ui.reply && (
            <p className={`line-clamp-2 text-[1.2rem] font-bold leading-snug ${replyTone}`} data-testid="reply">
              {ui.reply}
            </p>
          )}
          {ui.micError && <p className="text-[15px] font-bold text-watch">{ui.micError}</p>}
        </div>
      </div>
      <p className="mx-auto max-w-5xl px-4 pb-2 text-[13px] text-ink-2" data-testid="disclaimer">
        Documentation and alert aid. Clinical decisions remain with the care provider.
      </p>
    </div>
  )
}
