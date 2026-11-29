import { settings } from '../store/settings'

/**
 * API keys come from the in-app settings sheet (kept in this browser only) or
 * from .env at build time. Keys in a browser bundle are visible to anyone with
 * the page, so never deploy a build with real keys baked in.
 */
export function sarvamKey(): string {
  return settings.get().sarvamKey || import.meta.env.VITE_SARVAM_API_KEY || ''
}

export function llmKey(): string {
  return settings.get().llmKey || import.meta.env.VITE_LLM_API_KEY || ''
}
