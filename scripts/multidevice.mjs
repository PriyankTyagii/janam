// Two nurses' phones and a station board on one ward code: the board must show both live.
// Uses the public ntfy server. Usage: npx vite preview --port 4173 & node scripts/multidevice.mjs
import { chromium } from 'playwright'
import { randomBytes } from 'node:crypto'

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/'
const CODE = `janam-test-${randomBytes(6).toString('hex')}`
let failed = false
const fail = (m) => { console.error(`FAIL: ${m}`); failed = true }
const ok = (m) => console.log(`ok: ${m}`)
const browser = await chromium.launch()

async function device(nurse) {
  const ctx = await browser.newContext({ viewport: { width: 430, height: 932 } })
  const page = await ctx.newPage()
  await page.goto(`${BASE}?mute=1&guest=1#/`)
  await page.evaluate(({ code, nurse }) => {
    localStorage.clear()
    localStorage.setItem('janam:settings', JSON.stringify({ lang: 'en', wakeWord: false, notifyTopic: code, nurseName: nurse }))
  }, { code: CODE, nurse })
  await page.reload()
  return page
}
async function say(page, text) {
  await page.keyboard.press('Escape')
  await page.getByLabel('Settings').click()
  await page.getByTestId('typed-command').fill(text)
  await page.getByTestId('typed-command').press('Enter')
  await page.waitForFunction(() => !/Writing/.test(document.querySelector('[data-testid="voice-status"]')?.textContent ?? ''), null, { timeout: 30000 })
  await page.waitForTimeout(300)
}

const board = await device('Station')
await board.goto(`${BASE}?mute=1&guest=1#/board`)
await board.waitForSelector('[data-testid="board-live"]:has-text("Live")', { timeout: 15000 })
ok(`station board connected to ward ${CODE}`)

const meena = await device('Sister Meena')
const kavya = await device('Sister Kavya')
await say(meena, 'new patient bed 11 five centimetre')
await say(meena, 'skip')
await say(kavya, 'new patient bed 140 four centimetre')
await say(kavya, 'skip')
await say(kavya, 'bed 140 dhadkan 176')

await board.getByTestId('board-bed-11').waitFor({ timeout: 15000 })
await board.waitForSelector('[data-testid="board-bed-140"][data-status="red"]', { timeout: 15000 })
const t140 = await board.getByTestId('board-bed-140').textContent()
const t11 = await board.getByTestId('board-bed-11').textContent()
if (!/Sister Kavya/.test(t140) || !/not acknowledged/.test(t140)) fail(`bed 140 card: ${t140}`)
else ok(`board shows bed 140 red from Sister Kavya's phone: "${t140.replace(/\s+/g, ' ').slice(0, 90)}…"`)
if (!/Sister Meena/.test(t11)) fail(`bed 11 card: ${t11}`)
else ok("board shows bed 11 from Sister Meena's phone")

await say(kavya, 'bed 140 dekh liya')
await board.waitForFunction(() => /\(acknowledged\)/.test(document.querySelector('[data-testid="board-bed-140"]')?.textContent ?? ''), null, { timeout: 15000 })
ok('acknowledgement on one phone shows on the board within seconds')
await board.screenshot({ path: 'docs/station-board.png' })

await browser.close()
console.log(failed ? 'MULTI-DEVICE FAILED' : 'MULTI-DEVICE PASSED')
process.exitCode = failed ? 1 : 0
