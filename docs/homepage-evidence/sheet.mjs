// Contact sheet: node sheet.cjs out.jpg cols tileW img1 img2 ...
import sharp from 'sharp'
const [out, cols, tileW, ...files] = process.argv.slice(2)
;(async () => {
  const c = +cols, w = +tileW
  const tiles = await Promise.all(files.map(f => sharp(f).resize({ width: w }).flatten({ background: '#777' }).toBuffer({ resolveWithObject: true })))
  const h = Math.max(...tiles.map(t => t.info.height))
  const rows = Math.ceil(tiles.length / c)
  await sharp({ create: { width: c * w + (c + 1) * 8, height: rows * h + (rows + 1) * 8, channels: 3, background: '#222' } })
    .composite(tiles.map((t, i) => ({ input: t.data, left: 8 + (i % c) * (w + 8), top: 8 + Math.floor(i / c) * (h + 8) })))
    .jpeg({ quality: 82 }).toFile(out)
})()
