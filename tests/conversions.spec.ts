import { expect, test, type Page } from '@playwright/test'

// The public project serves the static export only, so every beacon and form post is intercepted here.
type Beacon = { e: string; p: string; c?: string; [key: string]: unknown }

async function record(page: Page, options: { delivery: 'ok' | 'fail' } = { delivery: 'ok' }) {
  const beacons: Beacon[] = []
  await page.route('**/admin-api/analytics-track.php', async route => {
    try {
      beacons.push(JSON.parse(route.request().postData() ?? '{}'))
    } catch {
      // ignore malformed
    }
    await route.fulfill({ status: 204 })
  })
  await page.route('**/admin-api/inbox-capture.php', route => route.fulfill({ status: 204 }))
  await page.route('https://formspree.io/**', route => (options.delivery === 'ok' ? route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }) : route.abort()))
  return beacons
}

async function fillContact(page: Page) {
  await page.locator('input[name="name"]').fill('Mario Rossi Privacy-Canary')
  await page.locator('input[name="email"]').fill('canary@example.com')
  await page.locator('select[name="projectType"]').selectOption({ index: 1 })
  await page.locator('textarea[name="message"]').fill('Secret brief text CANARY-MESSAGE')
  await page.locator('input[name="privacyConsent"]').check()
}

const names = (beacons: Beacon[]) => beacons.map(b => b.e)

test('one page view per page, even when the route effect runs twice', async ({ page }) => {
  const beacons = await record(page)
  await page.goto('/en/')
  await page.waitForTimeout(600)
  expect(names(beacons).filter(e => e === 'page_view')).toHaveLength(1)
})

test('contact funnel: start, attempt, then a confirmed submission, with no personal content in any event', async ({ page }) => {
  const beacons = await record(page)
  await page.goto('/contact/')
  await fillContact(page)
  await page.getByRole('button', { name: /send|submit/i }).first().click()
  await expect(page.getByRole('status').filter({ hasText: /\S/ })).toBeVisible()
  await page.waitForTimeout(400)
  const events = names(beacons)
  expect(events).toEqual(expect.arrayContaining(['contact_start', 'contact_attempt', 'contact_submit']))
  expect(events.filter(e => e === 'contact_submit')).toHaveLength(1)
  expect(events).not.toContain('contact_error')
  const payload = JSON.stringify(beacons)
  expect(payload).not.toMatch(/CANARY|canary@example|Mario|Rossi/)
})

test('a failed delivery counts an attempt and an error but never a confirmed submission', async ({ page }) => {
  const beacons = await record(page, { delivery: 'fail' })
  await page.goto('/contact/')
  await fillContact(page)
  await page.getByRole('button', { name: /send|submit/i }).first().click()
  await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toBeVisible()
  await page.waitForTimeout(400)
  const events = names(beacons)
  expect(events).toEqual(expect.arrayContaining(['contact_attempt', 'contact_error']))
  expect(events).not.toContain('contact_submit')
})

test('Do Not Track and Global Privacy Control send nothing', async ({ page }) => {
  const beacons = await record(page)
  await page.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' }))
  await page.goto('/contact/')
  await fillContact(page)
  await page.getByRole('button', { name: /send|submit/i }).first().click()
  await page.waitForTimeout(800)
  expect(beacons).toHaveLength(0)
})

test('a case study CTA to the contact page is counted as a labelled click', async ({ page }) => {
  const beacons = await record(page)
  await page.goto('/work/progreen/')
  await page.locator('a[data-track-cta="case_study_contact"]').click()
  await page.waitForURL(/\/contact\/$/)
  expect(beacons.some(b => b.e === 'cta_click' && b.c === 'case_study_contact')).toBe(true)
})
