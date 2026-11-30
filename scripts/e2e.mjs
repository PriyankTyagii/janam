// End-to-end check: open the built app, run Demo mode start to finish, and verify
// the partograph draws, the action-line alert fires and the referral panel opens.
// Then exercise a few typed commands on the live ward.
// Usage: npm run build && npx vite preview --port 4173 & node scripts/e2e.mjs
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/'
const SHOTS = process.env.SHOTS ?? 'docs'
mkdirSync(SHOTS, { recursive: true })

const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const ok = (msg) => console.log(`ok: ${msg}`)

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2 })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
// An outside API rate-limiting us (429) is handled by the app's fallback; it is not an app error.
page.on('console', (m) => m.type() === 'error' && !/status of 429/.test(m.text()) && errors.push(m.text()))

await page.goto(`${BASE}?mute=1#/`)
await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
await page.reload()

// ---- Demo mode: started from the landing page, the only place it is offered ----
await page.getByTestId('try-demo').click()
await page.getByTestId('disclaimer').waitFor()
ok('landing "Try the demo shift" opens the app, disclaimer visible')
if (await page.getByTestId('run-demo').count()) fail('the ward should not offer a demo button')
await page.getByTestId('bed-card-1').waitFor({ timeout: 15000 })
ok('demo admitted Bed 1')

// Mid-demo: Bed 2 should go amber after crossing the alert line
await page.waitForSelector('[data-testid="bed-card-2"][data-status="amber"]', { timeout: 30000 })
ok('Bed 2 crossed the alert line (amber)')
await page.screenshot({ path: `${SHOTS}/ward-mid-demo.png` })

// Range check prompt
await page.waitForFunction(() => document.querySelector('[data-testid="reply"]')?.textContent?.includes('140'), null, { timeout: 30000 })
ok('range check asked back about 14 vs 140')

// Finale: referral sheet opens after the action line is crossed
await page.waitForFunction(() => /action line/.test(document.querySelector('[data-testid="reply"]')?.textContent ?? ''), null, { timeout: 90000 })
await page.getByTestId('referral-sheet').waitFor({ timeout: 10000 }).catch(async (e) => {
  console.error('status:', await page.getByTestId('voice-status').textContent())
  console.error('reply:', await page.getByTestId('reply').textContent().catch(() => null))
  console.error('errors:', errors)
  await page.screenshot({ path: `${SHOTS}/failure.png` })
  throw e
})
ok('referral panel opened')
const href = await page.getByTestId('whatsapp-link').getAttribute('href')
if (!href?.startsWith('https://wa.me/?text=')) fail(`bad WhatsApp link: ${href}`)
else ok('WhatsApp share link is pre-filled')
const reply = await page.getByTestId('reply').textContent()
if (!/action line/i.test(reply ?? '')) fail(`spoken alert missing action line: ${reply}`)
else ok(`spoken alert: "${reply}"`)
await page.screenshot({ path: `${SHOTS}/referral.png` })

// The rest of the story: acknowledgement, undo retraction, delivery, report
await page.getByTestId('alerts-view').waitFor({ timeout: 30000 })
ok('demo opens the Alerts screen for "dekh liya"')
await page.getByTestId('delivered-banner').waitFor({ timeout: 30000 })
ok('demo delivers Bed 3 and offers the printable partograph')
await page.getByTestId('report-view').waitFor({ timeout: 30000 })
await page.waitForFunction(() => !document.querySelector('[data-testid="voice-status"]')?.textContent?.startsWith('Demo, step'), null, { timeout: 30000 })
const alertLog = await page.getByTestId('alert-table').textContent()
if (!/Retracted/.test(alertLog) || !/fetal|action line/i.test(alertLog)) fail(`report alert log: ${alertLog.slice(0, 200)}`)
else ok('demo ends on the shift report, with the undone fever alert shown as retracted')

// Chart view for Bed 2
await page.evaluate(() => { location.hash = "#/" })
await page.getByTestId('bed-card-2').click()
await page.getByTestId('bed-view').waitFor()
const marks = await page.locator('[data-testid="partograph-chart"] .recharts-scatter-symbol, [data-testid="partograph-chart"] .recharts-symbols').count()
const lines = await page.locator('[data-testid="partograph-chart"] .recharts-reference-line').count()
if (lines < 2) fail(`expected alert + action lines, found ${lines} reference lines`)
else ok(`partograph drew ${lines} reference lines and ${marks} dilation marks`)
const lineStatus = await page.getByTestId('line-status').textContent()
if (!/action line/i.test(lineStatus ?? '')) fail(`line status: ${lineStatus}`)
else ok('chart reports the action line')
await page.screenshot({ path: `${SHOTS}/partograph.png`, fullPage: true })

await page.evaluate(() => { location.hash = "#/" })
await page.waitForSelector('[data-testid="bed-card-2"][data-status="red"]', { timeout: 10000 })
ok('Bed 2 card is red on the ward')
if ((await page.getByTestId('bed-card-1').getAttribute('data-status')) !== 'green') fail('Bed 1 should end on track (green)')
else ok('Bed 1 ends on track (green)')
await page.waitForTimeout(1800)
await page.screenshot({ path: `${SHOTS}/ward-final.png` })
// Night mode lives in Settings now (light is the default)
await page.getByLabel('Settings').click()
await page.getByTestId('night-mode').check()
await page.keyboard.press('Escape')
await page.waitForTimeout(300)
await page.screenshot({ path: `${SHOTS}/ward-night.png` })
await page.getByLabel('Settings').click()
await page.getByTestId('night-mode').uncheck()
await page.keyboard.press('Escape')

// Desktop screenshot for the README
await page.setViewportSize({ width: 1280, height: 860 })
await page.waitForTimeout(300)
await page.screenshot({ path: `${SHOTS}/ward-desktop.png` })
await page.setViewportSize({ width: 430, height: 932 })

// ---- Live ward with typed commands (same engine as voice) ----
await page.getByTestId('exit-demo').click()
async function say(text) {
  await page.keyboard.press('Escape') // close a referral panel left open by a red alert
  await page.getByLabel('Settings').click()
  await page.getByTestId('typed-command').fill(text)
  await page.getByTestId('typed-command').press('Enter')
  // Wait for the engine to finish (an LLM call can take ~1 s when a key is set)
  await page.waitForFunction(() => !/Writing/.test(document.querySelector('[data-testid="voice-status"]')?.textContent ?? ''), null, { timeout: 30000 })
  await page.waitForTimeout(300)
  return page.getByTestId('reply').textContent()
}
let r = await say('New patient Bed 3, active labour, four centimetre')
if (!/Bed 3|बेड 3/.test(r ?? '')) fail(`admit reply: ${r}`)
else ok(`admit: "${r}"`)
r = await say('Bed 3, chhe centimetre, dhadkan 140, das minute mein teen contraction, BP 120 by 80')
if (!/6 centimetre/.test(r ?? '') || !/FHR 140/.test(r ?? '') || !/120 by 80/.test(r ?? '')) fail(`reading reply: ${r}`)
else ok(`reading: "${r}"`)
await say('skip') // close the follow-up so the next line tests the single-bed assumption
r = await say('dhadkan 170')
if (!/मान लिया|Assuming/.test(r ?? '')) fail(`single-bed assumption: ${r}`)
else ok(`assumed the only bed: "${r}"`)
await page.waitForSelector('[data-testid="bed-card-3"][data-status="red"]')
ok('FHR 170 turned Bed 3 red')
await page.keyboard.press('Escape')
r = await say('galat hai')
if (!/हटा|removed/.test(r ?? '')) fail(`undo: ${r}`)
else ok(`undo: "${r}"`)
await page.waitForSelector('[data-testid="bed-card-3"][data-status="green"]')
ok('undo restored green status')
r = await say('Bed 3 delivered, 3:40, baby girl, cried at birth')
await page.getByTestId('delivered-banner').waitFor()
ok(`delivered: "${r}"`)
await page.getByTestId('print-link').click()
await page.getByTestId('print-view').waitFor()
ok('printable partograph opens')

// ---- Alert lifecycle: badge, acknowledge by voice ----
await page.evaluate(() => { location.hash = "#/" })
await page.getByLabel('Settings').click()
await page.getByTestId('nurse-name').fill('Sister Meena')
await page.keyboard.press('Escape')
await say('new patient bed 120 five centimetre')
await say('skip')
await say('bed 120 dhadkan 178')
await page.locator('[data-testid="alert-badge"]:visible').waitFor()
ok(`alert badge shows ${await page.locator('[data-testid="alert-badge"]:visible').textContent()} open`)
await page.evaluate(() => { location.hash = "#/alerts" })
await page.getByTestId('open-alert-120').waitFor()
ok('3-digit bed 120 alert listed on the Alerts screen')
r = await say('bed 120 dekh liya')
if (!/acknowledged|देख लिया/.test(r ?? '')) fail(`ack: ${r}`)
else ok(`acknowledged by voice: "${r}"`)
if (await page.getByTestId('alert-badge').count()) fail('badge should clear after acknowledging')
else ok('alert badge cleared')

// ---- Shift report: accountability ----
await page.evaluate(() => { location.hash = "#/report" })
await page.getByTestId('report-view').waitFor()
const alertRow = await page.getByTestId('alert-table').textContent()
if (!/120/.test(alertRow) || !/Sister Meena/.test(alertRow)) fail(`report alert table missing bed 120 / nurse: ${alertRow.slice(0, 200)}`)
else ok('report shows the bed 120 alert acknowledged by Sister Meena')
const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('report-csv').click()])
const csv = await (await import('node:fs')).promises.readFile(await dl.path(), 'utf8')
if (!/^type,time,bed,nurse/.test(csv) || !/Sister Meena/.test(csv) || !/bed 120 dhadkan 178/.test(csv)) fail('CSV export incomplete')
else ok(`CSV export: ${csv.trim().split('\n').length - 1} rows`)
await page.screenshot({ path: `${SHOTS}/report.png`, fullPage: true })

// ---- Doctor push notification through ntfy (network; opt in with E2E_NTFY=1) ----
if (process.env.E2E_NTFY) {
  await page.getByLabel('Settings').click()
  await page.getByTestId('doctor-alerts-toggle').check()
  const topic = await page.getByTestId('notify-topic').textContent()
  await page.keyboard.press('Escape')
  await say('new patient bed 7 six centimetre')
  await say('skip')
  await say('bed 7 meconium liquor')
  await say('bed 7 dekh liya')
  await page.waitForTimeout(2500)
  const res = await fetch(`https://ntfy.sh/${topic}/json?poll=1&since=10m`)
  const titles = (await res.text()).trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).title)
  if (!titles.some((t) => /Bed 7, meconium/.test(t))) fail(`doctor push missing; got ${JSON.stringify(titles)}`)
  else ok(`doctor push delivered: "${titles.find((t) => /Bed 7, meconium/.test(t))}"`)
  if (!titles.some((t) => /Bed 7 alert acknowledged/.test(t))) fail('acknowledgement push missing')
  else ok('acknowledgement push delivered')
}

if (errors.length) fail(`console errors:\n${errors.join('\n')}`)
await browser.close()
console.log(process.exitCode ? 'E2E FAILED' : 'E2E PASSED')
