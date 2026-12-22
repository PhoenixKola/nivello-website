import { expect, test } from '@playwright/test'
import { failOnCspViolations } from './csp-guard'

failOnCspViolations()

const pages = ['/', '/en/', '/services/', '/it/services/development/', '/work/', '/it/work/progreen/', '/process/', '/contact/', '/it/chi-siamo/', '/privacy/', '/admin/']

for (const path of pages) {
  test(`${path} ships a Content-Security-Policy and renders without violations`, async ({ page }) => {
    await page.goto(path)
    const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
    expect(policy).toContain("object-src 'none'")
    expect(policy).toContain("base-uri 'self'")
    await page.waitForLoadState('networkidle')
  })
}
