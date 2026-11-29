/** FNV-1a 32-bit hash as 8 hex chars. Must match scripts/make-demo-audio.mjs. */
export function fnv1a(text: string): string {
  let h = 0x811c9dc5
  for (const ch of new TextEncoder().encode(text)) {
    h ^= ch
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

export type Voice = 'janam' | 'nurse'

export function clipKey(voice: Voice, lang: string, text: string): string {
  return fnv1a(`${voice}|${lang}|${text}`)
}
