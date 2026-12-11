// Turns raw generations into runtime WebP assets under public/home/.
import sharp from 'sharp'
import fs from 'node:fs'
const R = 'docs/homepage-evidence/raw/', O = 'public/home/'
fs.mkdirSync(O, { recursive: true })
const webp = (src, out, width, q = 72, extra = {}) => sharp(R + src).resize({ width, withoutEnlargement: true }).webp({ quality: q, effort: 6, ...extra }).toFile(O + out)

async function alphaBounds(file) {
  const { data, info } = await sharp(Buffer.isBuffer(file) ? file : R + file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let x0 = info.width, y0 = info.height, x1 = 0, y1 = 0
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * 4 + 3] > 10) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  }
  return { x0, y0, x1, y1 }
}

;(async () => {
  // the studio desk: d1 (dusk) is the master; d2 (daylight) came back 1px narrower and is stretched to match
  const W = 1672, H = 941
  const light = await sharp(R + 'd2-desk-light.png').resize(W, H, { fit: 'fill' }).png().toBuffer()
  const a = await alphaBounds('d1-desk-dark.png'), b = await alphaBounds(light)
  // the desk runs off the right and bottom edges by design, so the box keeps those canvas edges
  const box = { left: Math.min(a.x0, b.x0) - 4, top: Math.min(a.y0, b.y0) - 4 }
  box.width = W - box.left
  box.height = H - box.top
  const screen = { sl: 812, st: 240, w: 731, h: 386 } // measured on d1 with measure.mjs; d2 matches within 1px
  const geo = {
    box,
    aspect: +(box.width / box.height).toFixed(4),
    screen: {
      left: +(100 * (screen.sl - box.left) / box.width).toFixed(3),
      top: +(100 * (screen.st - box.top) / box.height).toFixed(3),
      width: +(100 * screen.w / box.width).toFixed(3),
      height: +(100 * screen.h / box.height).toFixed(3)
    }
  }
  console.log(JSON.stringify(geo))
  for (const [src, name] of [[light, 'studio-object-light'], [R + 'd1-desk-dark.png', 'studio-object-dark']]) {
    for (const w of [1440, 820]) {
      await sharp(src).extract(box).resize({ width: w }).webp({ quality: 80, alphaQuality: 90, effort: 6 }).toFile(`${O}${name}-${w}.webp`)
    }
  }
  for (const [src, name] of [['d4-room-light.png', 'studio-room-light'], ['d3-room-dark.png', 'studio-room-dark']]) {
    await webp(src, `${name}-1920.webp`, 1920, 68)
    await webp(src, `${name}-1280.webp`, 1280, 66)
  }
  await webp('d6-room-light-portrait.png', 'studio-room-light-portrait.webp', 820, 66)
  await webp('d5-room-dark-portrait.png', 'studio-room-dark-portrait.webp', 820, 66)
  for (const slug of ['rombo-nord', 'le-camelie', 'gjergj-jozef-kola', 'consteam', 'your-assist-in-italy', 'progreen']) {
    await webp(`w-${slug}.png`, `world-${slug}-1920.webp`, 1920, 66)
    await webp(`w-${slug}.png`, `world-${slug}-1024.webp`, 1024, 64)
  }
  await webp('f1-fornace-hero.png', 'demo-hero.webp', 560, 72)
  await webp('f2-fornace-wheel.png', 'demo-wheel.webp', 320, 72)
  await webp('f3-fornace-glaze.png', 'demo-glaze.webp', 320, 72)
  await webp('l1-launch-photo.png', 'launch-photo.webp', 520, 70)
  await webp('l2-launch-sketch.png', 'launch-sketch.webp', 520, 70)
  fs.writeFileSync('docs/homepage-evidence/geometry.json', JSON.stringify(geo, null, 2))
})()
