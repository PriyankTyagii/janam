import type { LangCode } from '../types'
import { createStore, loadJSON, useStore } from './store'

export interface Settings {
  lang: LangCode
  theme: 'dark' | 'light'
  wakeWord: boolean
  sarvamKey: string
  llmKey: string
  /** ntfy topic the on-call doctor subscribes to. Empty = doctor alerts off. */
  notifyTopic: string
  /** ntfy server; a hospital can self-host one inside its network. */
  notifyServer: string
  /** Nurse on duty: stamped on every entry and acknowledgement. */
  nurseName: string
}

const DEFAULTS: Settings = {
  lang: 'hi',
  theme: 'light',
  wakeWord: true,
  sarvamKey: '',
  llmKey: '',
  notifyTopic: '',
  notifyServer: 'https://ntfy.sh',
  nurseName: '',
}

export const settings = createStore<Settings>(loadJSON('janam:settings', DEFAULTS), () => 'janam:settings')
export const useSettings = () => useStore(settings)

export function updateSettings(patch: Partial<Settings>) {
  settings.set((s) => ({ ...s, ...patch }))
}
