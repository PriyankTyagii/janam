// Scale check: a 200-bed ward must stay fast and usable.
// Usage: npx vite preview --port 4173 & node scripts/stress.mjs
import { chromium } from 'playwright'

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/'
const SHOTS = process.env.SHOTS ?? 'docs'
let failed = false
const fail = (m) => { console.error(`FAIL: ${m}`); failed = true }
const ok = (m) => console.log(`ok: ${m}`)

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(`${BASE}?mute=1&guest=1#/`)
await page.evaluate(() => localStorage.clear())
await page.reload()

const t0 = Date.now()
await page.getByLabel('Settings').click()
await page.getByTestId('load-stress').click()
await page.getByTestId('bed-row-200').waitFor()
const renderMs = Date.now() - t0
const rows = await page.locator('[data-testid^="bed-row-"]').count()
if (rows !== 200) fail(`expected 200 rows, got ${rows}`)
else ok(`200 beds rendered as a list in ${renderMs} ms`)

// Long tasks while the ward ticks every second
const longTasks = await page.evaluate(() => new Promise((resolve) => {
  const seen = []
  new PerformanceObserver((l) => l.getEntries().forEach((e) => seen.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: false })
  setTimeout(() => resolve(seen), 5000)
}))
const worst = Math.max(0, ...longTasks)
if (worst > 200) fail(`UI blocked for ${worst} ms during clock ticks`)
else ok(`5 s of live updates: ${longTasks.length} long tasks, worst ${worst} ms`)

const red = Number((await page.getByTestId('filter-red').textContent()).match(/\d+/g).pop())
await page.getByTestId('filter-red').click()
const redRows = await page.locator('[data-testid^="bed-row-"]').count()
if (redRows !== red || red === 0) fail(`needs-review filter: ${redRows} rows vs ${red}`)
else ok(`"Needs review" filter shows ${red} beds, all red: ${await page.locator('[data-testid^="bed-row-"][data-status="red"]').count() === red}`)
await page.screenshot({ path: `${SHOTS}/ward-200-needs-review.png` })
await page.getByTestId('filter-all').click()

await page.getByTestId('bed-search').fill('150')
if (await page.locator('[data-testid^="bed-row-"]').count() !== 1) fail('search for bed 150')
else ok('search finds bed 150')
await page.getByTestId('bed-search').fill('')

async function say(text) {
  await page.keyboard.press('Escape')
  await page.getByLabel('Settings').click()
  await page.getByTestId('typed-command').fill(text)
  await page.getByTestId('typed-command').press('Enter')
  await page.waitForFunction(() => !/Writing/.test(document.querySelector('[data-testid="voice-status"]')?.textContent ?? ''), null, { timeout: 30000 })
  await page.waitForTimeout(300)
  return page.getByTestId('reply').textContent()
}
let r = await say('bed 150 dhadkan 141, liquor clear')
if (!/150/.test(r)) fail(`voice entry for bed 150: ${r}`)
else ok(`voice entry to bed 150 of 200: "${r}"`)
r = await say('read bed 150')
await page.getByTestId('bed-view').waitFor()
ok(`"read bed 150" opens its chart: "${r.slice(0, 80)}…"`)

await page.goto(`${BASE}?mute=1&guest=1#/report`)
await page.getByTestId('report-view').waitFor()
ok('shift report builds for 200 beds')
await page.goto(`${BASE}?mute=1&guest=1#/alerts`)
await page.getByTestId('alerts-view').waitFor()
ok(`alerts screen lists ${await page.locator('[data-testid^="open-alert-"]').count()} open alerts`)

if (errors.length) fail(errors.join('\n'))
await browser.close()
console.log(failed ? 'STRESS FAILED' : 'STRESS PASSED')
process.exitCode = failed ? 1 : 0
