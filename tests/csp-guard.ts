import { expect, test, type Page } from '@playwright/test'

/** Registers hooks that fail each test in the file if its page logs a Content-Security-Policy violation. */
export function failOnCspViolations() {
  const violations = new WeakMap<Page, string[]>()
  test.beforeEach(({ page }) => {
    const seen: string[] = []
    violations.set(page, seen)
    page.on('console', message => {
      if (message.type() === 'error' && /Content Security Policy/i.test(message.text())) seen.push(message.text())
    })
  })
  test.afterEach(({ page }) => {
    expect(violations.get(page) ?? [], 'Content-Security-Policy violations').toEqual([])
  })
}
