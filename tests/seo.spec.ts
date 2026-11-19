import { expect, test } from '@playwright/test'

const SITE = 'https://www.nivello.it'

test('robots.txt blocks the admin and its API and points at the sitemap', async ({ request }) => {
  const body = await (await request.get('/robots.txt')).text()
  expect(body).toMatch(/Disallow: \/admin\//)
  expect(body).toMatch(/Disallow: \/admin-api\//)
  expect(body).toContain(`Sitemap: ${SITE}/sitemap.xml`)
})

test('sitemap lists unique canonical URLs, each existing, with EN/IT alternates', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text()
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1])
  expect(locs.length).toBeGreaterThan(20)
  expect(new Set(locs).size).toBe(locs.length)
  expect(locs.every(loc => loc.startsWith(SITE) && !loc.includes('/admin'))).toBe(true)
  expect(xml).toContain('hreflang="x-default"')
  for (const loc of locs.slice(0, 60)) {
    const res = await request.get(loc.replace(SITE, '') || '/')
    expect(res.status(), loc).toBe(200)
  }
})

const pages: [string, string, string][] = [
  ['/en/', `${SITE}/en/`, 'en'],
  ['/', `${SITE}/`, 'it'],
  ['/contact/', `${SITE}/contact/`, 'en'],
  ['/it/contact/', `${SITE}/it/contact/`, 'it'],
  ['/services/development/', `${SITE}/services/development/`, 'en'],
  ['/it/work/progreen/', `${SITE}/it/work/progreen/`, 'it']
]
for (const [path, canonical, lang] of pages) {
  test(`SEO head is complete and consistent: ${path}`, async ({ page }) => {
    await page.goto(path)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical)
    expect(await page.locator('link[rel="alternate"][hreflang]').count()).toBeGreaterThanOrEqual(3)
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveCount(1)
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{40,}/)
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(1)
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(page.locator('main')).toHaveCount(1)
  })
}

test('structured data is valid JSON, describes Nivello truthfully and invents no ratings or prices', async ({ page }) => {
  await page.goto('/en/')
  const raw = await page.locator('script[type="application/ld+json"]').first().textContent()
  const data = JSON.parse(raw ?? '{}')
  const types = data['@graph'].map((node: { '@type': string }) => node['@type'])
  expect(types).toEqual(expect.arrayContaining(['Organization', 'WebSite', 'ItemList']))
  expect(raw).not.toMatch(/aggregateRating|review|priceRange|offers|streetAddress/i)
})

test('the 404 page is noindex and returns a 404 status', async ({ page }) => {
  const response = await page.goto('/no-such-page/')
  expect(response?.status()).toBe(404)
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/)
})

test('Open Graph images resolve with an image content type', async ({ page, request }) => {
  const urls = new Set<string>()
  for (const path of ['/en/', '/', '/contact/', '/it/work/progreen/', '/services/development/']) {
    await page.goto(path)
    const content = await page.locator('meta[property="og:image"]').getAttribute('content')
    expect(content?.startsWith(`${SITE}/`), path).toBe(true)
    urls.add(content!.replace(SITE, ''))
  }
  for (const url of urls) {
    const res = await request.get(url)
    expect(res.status(), url).toBe(200)
    expect(res.headers()['content-type'], url).toMatch(/^image\//)
  }
})
