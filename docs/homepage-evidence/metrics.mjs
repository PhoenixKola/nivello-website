// Initial-load payload, LCP and CLS for the homepage (local static export, no throttling unless --slow).
import { chromium } from '@playwright/test'
const slow = process.argv.includes('--slow')
const browser = await chromium.launch()
for (const combo of [{ name: 'desktop', viewport: { width: 1440, height: 900 } }, { name: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 2 }]) {
  for (const path of ['/en/', '/']) {
    const ctx = await browser.newContext({ viewport: combo.viewport, isMobile: combo.isMobile, deviceScaleFactor: combo.deviceScaleFactor || 1 })
    const page = await ctx.newPage()
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Network.enable')
    if (slow) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 })
    const sizes = { js: 0, css: 0, img: 0, font: 0, doc: 0, other: 0 }
    const types = new Map()
    cdp.on('Network.responseReceived', e => types.set(e.requestId, e.type))
    cdp.on('Network.loadingFinished', e => {
      const t = types.get(e.requestId)
      const k = t === 'Script' ? 'js' : t === 'Stylesheet' ? 'css' : t === 'Image' ? 'img' : t === 'Font' ? 'font' : t === 'Document' ? 'doc' : 'other'
      sizes[k] += e.encodedDataLength
    })
    await page.addInitScript(() => {
      window.__lcp = 0; window.__cls = 0
      new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = e.startTime }).observe({ type: 'largest-contentful-paint', buffered: true })
      new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value }).observe({ type: 'layout-shift', buffered: true })
    })
    await page.goto(`http://localhost:4173${path}`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(3000)
    const { lcp, cls } = await page.evaluate(() => ({ lcp: Math.round(window.__lcp), cls: +window.__cls.toFixed(3) }))
    const kb = Object.fromEntries(Object.entries(sizes).map(([k, v]) => [k, Math.round(v / 1024)]))
    const total = Object.values(kb).reduce((a, b) => a + b, 0)
    console.log(`${combo.name} ${path} total=${total}KB`, JSON.stringify(kb), `LCP=${lcp}ms CLS=${cls}`)
    await ctx.close()
  }
}
await browser.close()
