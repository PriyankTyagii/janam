import type { LangCode } from '../types'
import { createStore, loadJSON, useStore } from './store'

export interface Settings {
  lang: LangCode
  theme: 'dark' | 'light'
  wakeWord: boolean
  sarvamKey: string
  llmKey: string
}

const DEFAULTS: Settings = {
  lang: 'hi',
  theme: 'light',
  wakeWord: true,
  sarvamKey: '',
  llmKey: '',
}

export const settings = createStore<Settings>(loadJSON('janam:settings', DEFAULTS), () => 'janam:settings')
export const useSettings = () => useStore(settings)

export function updateSettings(patch: Partial<Settings>) {
  settings.set((s) => ({ ...s, ...patch }))
}
