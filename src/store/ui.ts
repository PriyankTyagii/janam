import { createStore, useStore } from './store'

export type Phase = 'idle' | 'wake' | 'listening' | 'processing' | 'speaking'
export type ReplyKind = 'ok' | 'ask' | 'alert' | 'info' | 'error'

export interface UIState {
  phase: Phase
  heard: string
  reply: string
  replyKind: ReplyKind
  /** Patient whose referral panel is open. */
  referralFor: string | null
  /** Patient id that was just updated (for a brief highlight). */
  lastUpdated: string | null
  /** note: caption for the audience while the demo plays. */
  demo: { running: boolean; step: number; total: number; note?: string }
  micError: string | null
  /** Shown when the handover view is opened by voice. */
  handover: string
}

export const ui = createStore<UIState>({
  phase: 'idle',
  heard: '',
  reply: '',
  replyKind: 'info',
  referralFor: null,
  lastUpdated: null,
  demo: { running: false, step: 0, total: 0 },
  micError: null,
  handover: '',
})

export const useUI = () => useStore(ui)

export function patchUI(p: Partial<UIState>) {
  ui.set((s) => ({ ...s, ...p }))
}
