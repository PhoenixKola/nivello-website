// Screenshots each chapter of the homepage. usage: node chapters.mjs <baseUrl> <label> [desktop|mobile|both] [dark|light|both] [path]
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const [base = 'http://localhost:3100', label = 'dev', which = 'both', themes = 'dark', path = '/en/'] = process.argv.slice(2)
const out = `docs/homepage-evidence/shots/${label}`
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const sizes = { desktop: { viewport: { width: 1440, height: 900 } }, mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } }
for (const name of which === 'both' ? ['desktop', 'mobile'] : [which]) {
  for (const theme of themes === 'both' ? ['dark', 'light'] : [themes]) {
    const ctx = await browser.newContext({ ...sizes[name], colorScheme: theme })
    await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); localStorage.setItem('nv_privacy_notice', '1') } catch {} }, theme)
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    await page.goto(base + path, { waitUntil: 'networkidle' })
    await page.waitForTimeout(2500)
    await page.screenshot({ path: `${out}/${name}-${theme}-0-idea.png` })
    for (const [i, id] of ['design', 'engineering', 'product', 'work', 'start'].entries()) {
      await page.evaluate(id => { const el = document.getElementById(id); const top = el.getBoundingClientRect().top + scrollY; scrollTo({ top: top + (innerWidth >= 1024 ? 0 : -innerHeight * 0.1), behavior: 'instant' }) }, id)
      await page.waitForTimeout(1900)
      await page.screenshot({ path: `${out}/${name}-${theme}-${i + 1}-${id}.png` })
    }
    await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
    await page.waitForTimeout(900)
    await page.screenshot({ path: `${out}/${name}-${theme}-6-end.png` })
    if (errors.length) console.log(name, theme, 'ERRORS:', errors.slice(0, 5))
    await ctx.close()
  }
}
await browser.close()
console.log('saved', out)
