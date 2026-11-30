// Pre-record every line of Demo mode with Sarvam Bulbul, so the public site has natural
// voices with no API key in the bundle. Run once (and again whenever demo lines change):
//   npm run build && npx vite preview --port 4173 &
//   node scripts/make-demo-audio.mjs
// Reads VITE_SARVAM_API_KEY from .env. Writes public/demo-audio/*.mp3 + manifest.json.
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/'
const OUT = 'public/demo-audio'
const LANGS = (process.env.LANGS ?? 'hi,en').split(',')
const VOICES = { janam: { speaker: 'priya', pace: 1.0 }, nurse: { speaker: 'kavya', pace: 1.05 } }
const BCP = { hi: 'hi-IN', en: 'en-IN', mr: 'mr-IN', kn: 'kn-IN', ta: 'ta-IN', te: 'te-IN', bn: 'bn-IN' }

const key = (readFileSync('.env', 'utf8').match(/^VITE_SARVAM_API_KEY=(.*)$/m)?.[1] ?? '').trim()
if (!key) throw new Error('VITE_SARVAM_API_KEY is not set in .env')

// Must match src/lib/hash.ts
function fnv1a(text) {
  let h = 0x811c9dc5
  for (const b of Buffer.from(text, 'utf8')) {
    h ^= b
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}
const clipKey = (voice, lang, text) => fnv1a(`${voice}|${lang}|${text}`)

async function collect(lang) {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.goto(`${BASE}?collect=1&mute=1#/`)
  await page.evaluate((lang) => {
    localStorage.clear()
    sessionStorage.clear()
    localStorage.setItem('janam:settings', JSON.stringify({ lang, wakeWord: false }))
  }, lang)
  await page.reload()
  await page.getByTestId('try-demo').click()
  await page.getByTestId('report-view').waitFor({ timeout: 180000 })
  await page.waitForFunction(() => !document.querySelector('[data-testid="voice-status"]')?.textContent?.startsWith('Demo, step'), null, { timeout: 60000 })
  const lines = await page.evaluate(() => window.__janamSpoken ?? [])
  await browser.close()
  return lines
}

async function tts(text, lang, voice) {
  const { speaker, pace } = VOICES[voice]
  const res = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    headers: { 'api-subscription-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, target_language_code: BCP[lang], model: 'bulbul:v3', speaker, pace }),
  })
  if (!res.ok) throw new Error(`Sarvam ${res.status}: ${(await res.text()).slice(0, 200)}`)
  const { audios } = await res.json()
  return Buffer.from(audios[0], 'base64')
}

const all = new Map()
for (const lang of LANGS) {
  const a = await collect(lang)
  const b = await collect(lang)
  const sig = (xs) => xs.map((x) => `${x.voice}|${x.lang}|${x.text}`).join('\n')
  if (sig(a) !== sig(b)) {
    console.error('Demo lines differ between two runs; clips would not match. First difference:')
    const [sa, sb] = [sig(a).split('\n'), sig(b).split('\n')]
    const i = sa.findIndex((l, k) => l !== sb[k])
    console.error(`  run 1: ${sa[i]}\n  run 2: ${sb[i]}`)
    process.exit(1)
  }
  console.log(`${lang}: ${a.length} lines, identical across two runs`)
  for (const x of a) all.set(clipKey(x.voice, x.lang, x.text), x)
}

if (existsSync(OUT)) rmSync(OUT, { recursive: true })
mkdirSync(OUT, { recursive: true })
const tmp = join(tmpdir(), `janam-audio-${process.pid}`)
mkdirSync(tmp, { recursive: true })
const manifest = {}
let i = 0
for (const [k, x] of all) {
  const wav = join(tmp, `${k}.wav`)
  writeFileSync(wav, await tts(x.text, x.lang, x.voice))
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', wav, '-ac', '1', '-b:a', '48k', join(OUT, `${k}.mp3`)])
  manifest[k] = `${k}.mp3`
  console.log(`  ${++i}/${all.size} ${x.voice.padEnd(5)} ${x.lang} ${x.text.slice(0, 70)}`)
}
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 0))
rmSync(tmp, { recursive: true })
console.log(`Wrote ${all.size} clips to ${OUT}`)
