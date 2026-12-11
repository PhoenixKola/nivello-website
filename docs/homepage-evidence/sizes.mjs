// Hero + work chapter at several viewport sizes from the static export.
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const out = 'docs/homepage-evidence/shots/sizes'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
for (const [w, h, mobile] of [[1280, 720], [1920, 1080], [1024, 768], [768, 1024, true], [360, 740, true]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: !!mobile, hasTouch: !!mobile })
  await ctx.addInitScript(() => { localStorage.setItem('nv_privacy_notice', '1') })
  const page = await ctx.newPage()
  await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(2200)
  await page.screenshot({ path: `${out}/${w}x${h}-idea.png` })
  await page.evaluate(() => document.getElementById('work').scrollIntoView())
  await page.waitForTimeout(1800)
  await page.screenshot({ path: `${out}/${w}x${h}-work.png` })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  console.log(w, h, 'overflow', overflow)
  await ctx.close()
}
await browser.close()
