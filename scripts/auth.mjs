// Landing page and Firebase sign-in, end to end. Creates a throwaway account and deletes it.
// Usage: npx vite preview --port 4173 & node scripts/auth.mjs
import { chromium } from 'playwright'
import { randomBytes } from 'node:crypto'

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/'
const API_KEY = 'AIzaSyDCyfWYwqc6AId0B_J1z7QwX3Oz4i-uwCo'
const email = `janam-e2e-${randomBytes(5).toString('hex')}@example.com`
const password = `Test-${randomBytes(6).toString('hex')}`
let failed = false
const fail = (m) => { console.error(`FAIL: ${m}`); failed = true }
const ok = (m) => console.log(`ok: ${m}`)

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(`${BASE}?mute=1`)
await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
await page.reload()

await page.getByTestId('landing').waitFor()
ok('signed-out visitors see the landing page')
await page.waitForTimeout(1200) // let the hero entrance finish
await page.screenshot({ path: 'docs/landing.png' })
await page.screenshot({ path: 'docs/landing-full.png', fullPage: true })
await page.setViewportSize({ width: 430, height: 932 })
await page.waitForTimeout(300)
await page.screenshot({ path: 'docs/landing-mobile.png' })
await page.setViewportSize({ width: 1280, height: 860 })

// Validation happens before any network call
await page.getByTestId('hero-signin').click()
await page.getByTestId('auth-email').fill('not-an-email')
await page.getByTestId('auth-submit').click()
if (!(await page.getByRole('alert').textContent()).includes('full email')) fail('email validation')
else ok('bad email is caught under the field')

// Wrong password against the real Firebase project
await page.getByTestId('auth-email').fill(email)
await page.getByTestId('auth-password').fill('wrong-password-123')
await page.getByTestId('auth-submit').click()
await page.getByRole('alert').waitFor()
ok(`wrong credentials: "${await page.getByRole('alert').textContent()}"`)

// Create an account
await page.getByRole('button', { name: 'Create an account', exact: true }).click()
await page.getByTestId('auth-name').fill('Sister Test')
await page.getByTestId('auth-email').fill(email)
await page.getByTestId('auth-password').fill(password)
await page.screenshot({ path: 'docs/auth.png' })
await page.getByTestId('auth-submit').click()
await page.getByTestId('voice-status').waitFor({ timeout: 20000 })
ok('account created and the ward opens')
await page.getByLabel('Settings').click()
await page.waitForFunction(() => /Sister Test/.test(document.querySelector('[data-testid="account"]')?.textContent ?? ''), null, { timeout: 8000 }).catch(() => {})
const acct = await page.getByTestId('account').textContent()
if (!acct.includes(email) || !acct.includes('Sister Test')) fail(`account panel: ${acct}`)
else ok('Settings shows the signed-in nurse and email')
if ((await page.getByTestId('nurse-name').inputValue()) !== 'Sister Test') fail('nurse on duty not taken from the account')
else ok('account name becomes the nurse-on-duty stamp')

// Sign out, then sign back in
await page.getByTestId('sign-out').click()
await page.getByTestId('landing').waitFor()
ok('sign out returns to the landing page')
await page.getByTestId('nav-signin').click()
await page.getByTestId('auth-email').fill(email)
await page.getByTestId('auth-password').fill(password)
await page.getByTestId('auth-submit').click()
await page.getByTestId('voice-status').waitFor({ timeout: 20000 })
ok('signing back in opens the ward')

// Guest path from the landing page
await page.getByLabel('Settings').click()
await page.getByTestId('sign-out').click()
await page.getByTestId('try-demo').click()
await page.getByTestId('bed-card-1').waitFor({ timeout: 20000 })
ok('"Try the demo shift" runs the demo with no account')

// Clean up the throwaway account
const signIn = await (await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }),
})).json()
const del = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${API_KEY}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: signIn.idToken }),
})
if (!del.ok) fail(`could not delete test account ${email}`)
else ok('throwaway test account deleted')

if (errors.length) fail(errors.join('\n'))
await browser.close()
console.log(failed ? 'AUTH FAILED' : 'AUTH PASSED')
process.exitCode = failed ? 1 : 0
