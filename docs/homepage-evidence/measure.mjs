// Measures the alpha bounds of a cut-out and the blank screen rectangle inside it.
import sharp from 'sharp'
const file = process.argv[2]
sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }).then(({ data, info }) => {
  const { width: W, height: H } = info
  const px = (x, y) => { const i = (y * W + x) * 4; return [data[i], data[i + 1], data[i + 2], data[i + 3]] }
  let x0 = W, y0 = H, x1 = 0, y1 = 0, transparent = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = px(x, y)[3]
    if (a < 8) transparent++
    if (a > 200) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  }
  // screen: walk out from the centre of the opaque region while pixels stay light grey and flat
  const isScreen = ([r, g, b, a]) => a > 250 && r > 185 && g > 185 && b > 180 && Math.max(r, g, b) - Math.min(r, g, b) < 18
  const cy = Math.round(y0 + (y1 - y0) * 0.35), cx = Math.round((x0 + x1) / 2)
  let sl = cx, sr = cx, st = cy, sb = cy
  while (sl > 0 && isScreen(px(sl - 1, cy))) sl--
  while (sr < W - 1 && isScreen(px(sr + 1, cy))) sr++
  const mx = Math.round((sl + sr) / 2)
  while (st > 0 && isScreen(px(mx, st - 1))) st--
  while (sb < H - 1 && isScreen(px(mx, sb + 1))) sb++
  console.log(JSON.stringify({ W, H, transparentPct: +(100 * transparent / (W * H)).toFixed(1), bounds: { x0, y0, x1, y1 }, screen: { sl, st, sr, sb, w: sr - sl + 1, h: sb - st + 1, aspect: +((sr - sl + 1) / (sb - st + 1)).toFixed(4) }, centre: px(mx, Math.round((st + sb) / 2)) }))
})
