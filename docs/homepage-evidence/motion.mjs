// Motion evidence from the static export: transition frames, fast scroll/reverse, reduced motion, no-JS.
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const out = 'docs/homepage-evidence/shots/motion'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const base = 'http://localhost:4173/en/'
const init = ctx => ctx.addInitScript(() => { localStorage.setItem('nv_privacy_notice', '1') })

{ // transition frames: design -> engineering, product -> work, and the first-visit intro
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })
  await init(ctx)
  const page = await ctx.newPage()
  await page.goto(base)
  for (const ms of [120, 450, 900, 1600]) { await page.waitForTimeout(ms === 120 ? 120 : ms - [120, 450, 900, 1600][[120, 450, 900, 1600].indexOf(ms) - 1]); await page.screenshot({ path: `${out}/intro-${ms}ms.png`, clip: { x: 640, y: 300, width: 800, height: 520 } }) }
  const go = id => page.evaluate(id => scrollTo({ top: document.getElementById(id).getBoundingClientRect().top + scrollY, behavior: 'instant' }), id)
  for (const [from, to] of [['design', 'engineering'], ['product', 'work']]) {
    await go(from); await page.waitForTimeout(1800)
    await go(to)
    let last = 0
    for (const ms of [0, 300, 600, 900, 1400]) { await page.waitForTimeout(ms - last); last = ms; await page.screenshot({ path: `${out}/${from}-to-${to}-${ms}ms.png` }) }
  }
  // fast scroll to the end and straight back: the stage must settle on the right chapter
  const h = await page.evaluate(() => document.body.scrollHeight)
  for (let y = 0; y < h; y += 400) await page.evaluate(v => scrollTo(0, v), y)
  for (let y = h; y > 0; y -= 600) await page.evaluate(v => scrollTo(0, v), y)
  await go('engineering'); await page.waitForTimeout(80); await go('design'); await page.waitForTimeout(80); await go('engineering')
  await page.waitForTimeout(1600)
  console.log('after fast scroll/reverse: chapter', await page.locator('.rs').getAttribute('data-chapter'), 'stage', await page.locator('.rs-stage').getAttribute('data-chapter'))
  await page.screenshot({ path: `${out}/settled-after-fast-scroll.png` })
  // revisit in the same session skips the intro
  await page.goto(base); await page.waitForTimeout(150)
  console.log('revisit marks intro seen:', await page.evaluate(() => document.documentElement.dataset.realitySeen))
  await page.screenshot({ path: `${out}/revisit-150ms.png`, clip: { x: 640, y: 300, width: 800, height: 520 } })
  await ctx.close()
}
{ // reduced motion and no-JS
  for (const [name, opts] of [['reduced-motion', { reducedMotion: 'reduce' }], ['no-js', { javaScriptEnabled: false }]]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts })
    const page = await ctx.newPage()
    await page.goto(base)
    await page.waitForTimeout(800)
    await page.screenshot({ path: `${out}/${name}-top.png` })
    if (name === 'no-js') {
      const text = await page.locator('main').innerText()
      console.log('no-js has all chapters:', ['Structure first', 'Behind the interface', 'Then it goes live', 'Real projects, brought on stage.', 'Two quick answers'].every(s => text.includes(s)), '| launcher link:', await page.getByRole('link', { name: 'Start this project' }).getAttribute('href'))
      await page.evaluate(() => document.getElementById('work').scrollIntoView())
      await page.screenshot({ path: `${out}/no-js-work.png` })
    }
    await ctx.close()
  }
}
await browser.close()
