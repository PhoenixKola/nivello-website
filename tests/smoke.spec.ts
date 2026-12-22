import { expect, test } from '@playwright/test'
import { failOnCspViolations } from './csp-guard'

failOnCspViolations()

test('EN homepage renders', async ({ page }) => {
  await page.goto('/en/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page).toHaveTitle('Websites & Custom Web Applications | Nivello')
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Websites & Custom Web Applications | Nivello')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Modern web development')
  await expect(page.locator('main')).toHaveCount(1)
})

test('IT homepage renders', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'it')
  await expect(page).toHaveTitle('Siti web e applicazioni web su misura | Nivello')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Sviluppo web moderno')
})

test('main navigation reaches the work page', async ({ page }) => {
  await page.goto('/en/')
  const nav = page.getByRole('navigation', { name: 'Main navigation' }).first()
  await nav.getByRole('link', { name: 'Our Work' }).click()
  await expect(page).toHaveURL(/\/work\/$/)
  await expect(page).toHaveTitle('Work | Nivello')
  await expect(nav.getByRole('link', { name: 'Our Work' })).toHaveAttribute('aria-current', 'page')
})

test('theme toggle switches the theme', async ({ page }) => {
  await page.goto('/en/')
  const html = page.locator('html')
  await expect(html).toHaveClass(/\bdark\b/)
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await expect(html).not.toHaveClass(/\bdark\b/)
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await expect(html).toHaveClass(/\bdark\b/)
})

test('project launcher carries context into the contact form', async ({ page }) => {
  await page.goto('/en/')
  const launcher = page.getByRole('region', { name: 'Two quick answers, and your project is already taking shape.' })
  await launcher.getByRole('button', { name: /^Web app/ }).click()
  await launcher.getByRole('button', { name: /^Redesign/ }).click()
  await launcher.getByRole('link', { name: 'Start this project' }).click()
  await expect(page).toHaveURL(/\/contact\/\?build=app&stage=redesign$/)
  await expect(page.locator('select[name="projectType"]')).toHaveValue('Custom web app / software')
  await expect(page.locator('input[name="projectBrief"]')).toHaveValue('Web app / software · Redesign')
})

test('featured work defaults to ProGreen and exposes both project surfaces', async ({ page }) => {
  await page.goto('/en/')
  const spotlight = page.getByRole('region', { name: 'Real projects, brought on stage.' })
  const projectTabs = spotlight.getByRole('tab')

  await expect(projectTabs.first()).toHaveText('ProGreen')
  await expect(projectTabs.first()).toHaveAttribute('aria-selected', 'true')
  await expect(spotlight.getByText('01 / 06', { exact: true })).toBeVisible()
  await expect(spotlight.getByText('Public website', { exact: true })).toBeVisible()
  await expect(spotlight.getByText('Site-visit request as the primary conversion', { exact: true })).toBeVisible()

  const appMode = spotlight.getByRole('button', { name: 'Web app', exact: true })
  await appMode.focus()
  await appMode.press('Enter')
  await expect(appMode).toHaveAttribute('aria-pressed', 'true')
  await expect(spotlight.getByText('Operations web app', { exact: true })).toBeVisible()
  await expect(spotlight.getByText('Daily reports and progress updates', { exact: true })).toBeVisible()
  // The screenshot sits on the shared studio display, outside the panel; exactly one surface is exposed at a time.
  await expect(page.getByRole('img', { name: 'Anonymised preview of the ProGreen web app' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'ProGreen website preview' })).toHaveCount(0)
})

test('contact page loads without launcher context', async ({ page }) => {
  await page.goto('/contact/')
  await expect(page.getByRole('form', { name: 'Project enquiry form' })).toBeVisible()
  await expect(page.locator('select[name="projectType"]')).toHaveValue('')
  await expect(page.locator('input[name="projectBrief"]')).toHaveCount(0)
})

test('case study loads', async ({ page }) => {
  await page.goto('/work/progreen/')
  await expect(page).toHaveTitle('ProGreen case study | Nivello')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

for (const path of ['/', '/en/', '/it/services/', '/work/', '/contact/']) {
  test(`no horizontal overflow on mobile: ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(path)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
}

test('language switch links point to the matching page in the other language', async ({ page }) => {
  await page.goto('/it/work/progreen/')
  await expect(page.locator('a[href*="/it/it/"]')).toHaveCount(0)
  await expect(page.locator('header a[href="/work/progreen/"]').first()).toBeAttached()
  await page.goto('/services/development/')
  await expect(page.locator('header a[href="/it/services/development/"]').first()).toBeAttached()
  await page.goto('/about/')
  await expect(page.locator('header a[href="/it/chi-siamo/"]').first()).toBeAttached()
})

test('missing Italian URLs get the Italian 404: real 404 status, noindex, nested paths included', async ({ page }) => {
  for (const path of ['/it/pagina-inesistente/', '/it/servizi/inesistente/profondo/']) {
    const response = await page.goto(path)
    expect(response?.status(), path).toBe(404)
    await expect(page.locator('html')).toHaveAttribute('lang', 'it')
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('La pagina richiesta non è disponibile.')
    expect(new URL(page.url()).pathname).toBe(path)
  }
})

test('the 404 page offers the other language home, not a missing page', async ({ page }) => {
  const response = await page.goto('/this-page-does-not-exist/')
  expect(response?.status()).toBe(404)
  await expect(page.locator('header a[href="/"]').first()).toBeAttached()
  await expect(page.locator('a[href*="_not-found"]')).toHaveCount(0)
})

for (const [path, cta, email] of [['/en/', 'Start a conversation', 'office@nivello.it'], ['/', 'Iniziamo a parlarne', 'office@nivello.it']]) {
  test(`homepage footer renders once with working links (${path})`, async ({ page }) => {
    await page.goto(path)
    await expect(page.locator('footer#site-footer')).toHaveCount(1)
    const footer = page.locator('footer#site-footer')
    await expect(footer.getByRole('link', { name: cta })).toHaveAttribute('href', /contact\/$/)
    await expect(footer.getByRole('link', { name: email })).toHaveAttribute('href', `mailto:${email}`)
    await expect(footer.getByRole('link', { name: /Privacy/ })).toBeVisible()
  })
}


test('homepage renders the studio stage without a 3D canvas', async ({ page }) => {
  await page.goto('/en/')
  await expect(page.locator('.rs-stage')).toBeVisible()
  await expect(page.locator('canvas')).toHaveCount(0)
})

test('Italian is the default homepage and English remains accessible', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'it')
  await expect(page).toHaveTitle('Siti web e applicazioni web su misura | Nivello')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Sviluppo web moderno')
  await page.locator('header a[aria-label="English"]').first().click()
  await expect(page).toHaveURL(/\/en\/$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

for (const [from, to] of [['/it/', '/'], ['/it/impronta/', '/it/note-legali/']]) {
  test(`legacy URL ${from} permanently redirects to ${to}`, async ({ request }) => {
    const response = await request.get(from, { maxRedirects: 0 })
    expect(response.status()).toBe(301)
    expect(response.headers().location).toBe(to)
  })
}

test('the contact page shows its own form and no second footer pitch', async ({ page }) => {
  await page.goto('/contact/')
  await expect(page.locator('[data-footer-cta]')).toBeHidden()
  await page.goto('/services/')
  await expect(page.locator('[data-footer-cta]')).toBeVisible()
})

test('mobile menu opens, closes with Escape and returns focus to its button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/en/')
  const button = page.getByRole('button', { name: 'Open menu' })
  await button.click()
  const menu = page.locator('#mobile-menu')
  await expect(menu.getByRole('link', { name: 'Services' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused()
  await expect(menu).toHaveAttribute('inert', '')
})
