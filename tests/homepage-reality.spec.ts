import { expect, test, type Page } from '@playwright/test'

const projectOrder = [
  { slug: 'progreen', title: 'ProGreen', href: 'https://progreenitaly.com/' },
  { slug: 'rombo-nord', title: 'Rombo Nord', href: 'https://rombonord.com/it/' },
  { slug: 'le-camelie', title: 'Le Camelie', href: 'https://le-camelie.com/' },
  { slug: 'gjergj-jozef-kola', title: 'Gjergj Jozef Kola', href: 'https://gjergj-jozef-kola.com/' },
  { slug: 'consteam', title: 'Consteam', href: 'https://consteam.eu/' },
  { slug: 'your-assist-in-italy', title: 'Your Assist in Italy', href: 'https://yourassistinitaly.com/' }
]

const chapterOf = (page: Page) => page.locator('.rs').getAttribute('data-chapter')

test('all six chapters render as semantic sections in order, with a working chapter rail', async ({ page }) => {
  await page.goto('/en/')
  const ids = await page.locator('[data-panel]').evaluateAll(nodes => nodes.map(node => node.id))
  expect(ids).toEqual(['idea', 'design', 'engineering', 'product', 'work', 'start'])
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  for (const name of ['Structure first. Then everything that makes it yours.', 'Behind the interface, an architecture that holds.', 'Then it goes live, on every screen.']) {
    await expect(page.getByRole('heading', { level: 2, name })).toBeAttached()
  }
  await expect(page.getByText('Illustrative architecture. Every project is shaped to its own needs.')).toBeAttached()
  await expect(page.getByText('Concept demo: a fictional ceramics studio, not a client project.')).toBeAttached()

  const rail = page.getByRole('navigation', { name: 'Homepage chapters' })
  await expect(rail.getByRole('link')).toHaveCount(6)
  await rail.getByRole('link', { name: /05/ }).click()
  await expect(page).toHaveURL(/#work$/)
  await expect.poll(() => chapterOf(page)).toBe('4')
  await page.goBack()
  await expect(page).toHaveURL(/\/en\/$/)
})

test('hero trust carousel shows each client once to assistive tech, ProGreen first, linking to case studies', async ({ page }) => {
  await page.goto('/')
  const hero = page.locator('#idea')
  await expect(hero.getByText('Hanno scelto Nivello')).toBeVisible()
  const links = hero.getByRole('link', { name: /^Vedi progetto: / })
  await expect(links).toHaveCount(6)
  await expect(links.first()).toHaveAttribute('href', '/it/work/progreen/')
  // looping copies exist for the animation but are hidden and unfocusable
  await expect(hero.locator('.rs-trust-row[aria-hidden="true"] a[tabindex="-1"]')).toHaveCount(12)
  // one line: every visible logo shares the same vertical centre
  const centres = await links.evaluateAll(nodes => nodes.map(node => { const r = node.getBoundingClientRect(); return Math.round(r.top + r.height / 2) }))
  expect(Math.max(...centres) - Math.min(...centres)).toBeLessThanOrEqual(1)
})

test('deep links land on their chapter and arm the matching world', async ({ page }) => {
  await page.goto('/en/#engineering')
  await expect.poll(() => chapterOf(page)).toBe('2')
  await page.goto('/en/#work')
  await expect.poll(() => chapterOf(page)).toBe('4')
  await expect(page.locator('.rs-world.is-on')).toHaveAttribute('data-slug', 'progreen')
  await expect(page.locator('.rs-world.is-on')).toHaveAttribute('data-armed', 'true')
  // Worlds far from the current project are not fetched on arrival.
  await expect(page.locator('.rs-world[data-armed="true"]')).toHaveCount(3)
})

test('every real project can be staged, with correct case-study and live links', async ({ page }) => {
  await page.goto('/en/#work')
  const work = page.getByRole('region', { name: 'Real projects, brought on stage.' })
  const tabs = work.getByRole('tab')
  await expect(tabs).toHaveText(projectOrder.map(project => project.title))

  for (const [index, project] of projectOrder.entries()) {
    await tabs.nth(index).click()
    await expect(tabs.nth(index)).toHaveAttribute('aria-selected', 'true')
    await expect(work.getByRole('heading', { level: 3 })).toHaveText(project.title)
    await expect(work.getByRole('link', { name: 'View case study' })).toHaveAttribute('href', `/work/${project.slug}/`)
    await expect(work.getByRole('link', { name: 'Visit live site' })).toHaveAttribute('href', project.href)
    await expect(page.getByRole('img', { name: `${project.title} website preview` })).toBeVisible()
    await expect(page.locator('.rs-world.is-on')).toHaveAttribute('data-slug', project.slug)
  }
})

test('rapid project changes settle on one coherent selection, by keyboard and buttons', async ({ page }) => {
  await page.goto('/en/#work')
  const work = page.getByRole('region', { name: 'Real projects, brought on stage.' })
  const next = work.getByRole('button', { name: 'Next project' })
  for (let i = 0; i < 9; i++) await next.click({ delay: 0 })
  await expect(work.getByText('04 / 06', { exact: true })).toBeVisible()
  await expect(work.getByRole('tab', { selected: true })).toHaveText('Gjergj Jozef Kola')
  await expect(page.locator('.pj-media img.is-on')).toHaveCount(1)
  await expect(page.locator('.rs-world.is-on')).toHaveCount(1)

  const selected = work.getByRole('tab', { selected: true })
  await selected.focus()
  await selected.press('End')
  await expect(work.getByRole('tab', { selected: true })).toHaveText('Your Assist in Italy')
  await expect(work.getByRole('tab', { selected: true })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(work.getByRole('tab', { selected: true })).toHaveText('ProGreen')
  await expect(work.getByRole('tab').filter({ hasText: 'Rombo Nord' })).toHaveAttribute('tabindex', '-1')
})

test('the ProGreen app view stays private: redacted image, no live link, no reachable app URL', async ({ page }) => {
  await page.goto('/en/#work')
  const work = page.getByRole('region', { name: 'Real projects, brought on stage.' })
  await work.getByRole('button', { name: 'Web app', exact: true }).click()
  await expect(work.getByText('Operations web app', { exact: true })).toBeVisible()
  await expect(work.getByRole('link', { name: 'Visit live site' })).toHaveCount(0)
  await expect(page.locator('.pj-address')).toContainText('Private workspace')
  await expect(page.locator('.pj-media img.is-on')).toHaveAttribute('src', /work-progreen-app-redacted/)
  const hrefs = await page.locator('a[href]').evaluateAll(links => links.map(link => link.getAttribute('href') ?? ''))
  expect(hrefs.filter(href => /app\.|dashboard|gestionale|admin/i.test(href))).toEqual([])
  // Switching project always returns to the public surface.
  await work.getByRole('button', { name: 'Next project' }).click()
  await work.getByRole('button', { name: 'Previous project' }).click()
  await expect(work.getByText('Public website', { exact: true })).toBeVisible()
})

test('the concept demo is driven by real controls and never sends anything', async ({ page }) => {
  const requests: string[] = []
  page.on('request', request => requests.push(request.url()))
  await page.goto('/en/#product')
  await expect.poll(() => chapterOf(page)).toBe('3')
  const product = page.getByRole('region', { name: 'Then it goes live, on every screen.' })
  await product.getByRole('button', { name: 'Studio' }).click()
  await expect(page.locator('.pd-title')).toContainText('Six wheels, one kiln, plenty of light.')
  const seat = product.getByRole('button', { name: 'Request a seat' })
  await expect(seat).toBeDisabled()
  await product.getByRole('button', { name: /^Firing service/ }).click()
  await seat.click()
  await expect(product.getByRole('button', { name: /demo only, nothing is sent/ })).toBeDisabled()
  // Nothing reaches the form endpoint, the admin API (other than first-party analytics) or any third party.
  expect(requests.filter(url => /formspree|admin-api\/(?!analytics-track)/.test(url) || !url.startsWith('http://localhost:4173/'))).toEqual([])
})

test('design chapter toggles between the registered wireframe and the visual design', async ({ page }) => {
  await page.goto('/en/#design')
  await expect.poll(() => page.locator('.rs').getAttribute('data-design')).toBe('visual')
  await page.getByRole('button', { name: 'Wireframe', exact: true }).click()
  await expect(page.locator('.rs')).toHaveAttribute('data-design', 'wire')
  await page.getByRole('button', { name: 'Visual design', exact: true }).click()
  await expect(page.locator('.rs')).toHaveAttribute('data-design', 'visual')
})

test('every launcher combination builds the exact contact handoff, and skipping is always possible', async ({ page }) => {
  await page.goto('/en/#start')
  const launcher = page.getByRole('region', { name: 'Two quick answers, and your project is already taking shape.' })
  const cta = launcher.getByRole('link', { name: 'Start this project' })
  await expect(cta).toHaveAttribute('href', '/contact/')
  await expect(launcher.getByRole('link', { name: 'Go straight to the contact form' })).toHaveAttribute('href', '/contact/')
  const builds = [['website', /^Website/], ['app', /^Web app/], ['unsure', /^Not sure yet/]] as const
  const stages = [['new', /^New project/], ['redesign', /^Redesign/], ['improve', /^Improve an existing/]] as const
  for (const [build, buildName] of builds) {
    await launcher.getByRole('button', { name: buildName }).click()
    await expect(page.locator('.ls')).toHaveAttribute('data-build', build)
    for (const [stage, stageName] of stages) {
      await launcher.getByRole('button', { name: stageName }).click()
      await expect(cta).toHaveAttribute('href', `/contact/?build=${build}&stage=${stage}`)
      await expect(page.locator('.ls')).toHaveAttribute('data-stage', stage)
      await expect(launcher.getByText(/^Brief ready:/)).toBeVisible()
    }
  }
  // Deselecting falls back to a partial brief.
  await launcher.getByRole('button', { name: /^Improve an existing/ }).click()
  await expect(cta).toHaveAttribute('href', '/contact/?build=unsure')
  await expect(launcher.getByText('One more answer.')).toBeVisible()
})

test('Italian homepage tells the same six-chapter story with Italian handoffs', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 2, name: 'Progetti reali, portati in scena.' })).toBeAttached()
  const launcher = page.getByRole('region', { name: 'Due risposte veloci, e il progetto prende già forma.' })
  await launcher.getByRole('button', { name: /^Sito web/ }).click()
  await launcher.getByRole('button', { name: /^Nuovo progetto/ }).click()
  await expect(launcher.getByRole('link', { name: 'Avvia questo progetto' })).toHaveAttribute('href', '/it/contact/?build=website&stage=new')
  await expect(page.getByRole('navigation', { name: 'Capitoli della homepage' }).getByRole('link')).toHaveCount(6)
})

test('mobile keeps the display in view while the story scrolls, without overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/en/#work')
  await expect.poll(() => chapterOf(page)).toBe('4')
  const band = await page.locator('.rs-stage').boundingBox()
  expect(band && band.y >= 0 && band.y < 120).toBeTruthy()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  await expect(page.getByRole('link', { name: 'View our work' })).toBeAttached()
})
