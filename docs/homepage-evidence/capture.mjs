// Captures homepage screenshots from the static export served on :4173.
// usage: BASE=http://localhost:4173 node docs/homepage-evidence/capture.mjs <label> [full|steps|top]
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const label = process.argv[2] || 'shot'
const mode = process.argv[3] || 'full'
const BASE = process.env.BASE || 'http://localhost:4173'
const out = `docs/homepage-evidence/shots/${label}`
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const combos = [
  { name: 'desktop', viewport: { width: 1440, height: 900 } },
  { name: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
]
for (const combo of combos) {
  for (const path of ['/', '/en/']) {
    for (const theme of ['dark', 'light']) {
      const ctx = await browser.newContext({ viewport: combo.viewport, isMobile: combo.isMobile, hasTouch: combo.hasTouch, deviceScaleFactor: combo.deviceScaleFactor || 1, colorScheme: theme })
      await ctx.addInitScript(t => { try { localStorage.setItem('theme', t) } catch {} }, theme)
      const page = await ctx.newPage()
      await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(2600)
      const base = `${out}/${combo.name}-${path === '/' ? 'it' : 'en'}-${theme}`
      if (mode === 'top') {
        await page.screenshot({ path: `${base}-top.png` })
      } else if (mode === 'full') {
        await page.screenshot({ path: `${base}-top.png` })
        await page.screenshot({ path: `${base}-full.png`, fullPage: true })
      } else {
        const h = await page.evaluate(() => document.documentElement.scrollHeight)
        const step = combo.viewport.height * 0.9
        for (let y = 0, i = 0; y < h; y += step, i++) {
          await page.evaluate(v => window.scrollTo(0, v), y)
          await page.waitForTimeout(1300)
          await page.screenshot({ path: `${base}-${String(i).padStart(2, '0')}.png` })
        }
      }
      await ctx.close()
    }
  }
}
await browser.close()
console.log('saved to', out)
