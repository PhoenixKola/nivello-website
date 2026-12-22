// Minimal static server for the exported site, mirroring the production Apache setup
// (directory index.html, 404.html fallback). Used by the Playwright smoke tests.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'

const root = resolve('out')
const port = Number(process.env.PORT || 4173)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json'
}

async function resolveFile(pathname) {
  const target = normalize(join(root, decodeURIComponent(pathname)))
  if (!target.startsWith(root)) return null
  try {
    const info = await stat(target)
    return info.isDirectory() ? join(target, 'index.html') : target
  } catch {
    return null
  }
}

// Mirrors the permanent redirects in public/.htaccess.
const redirects = { '/it': '/', '/it/': '/', '/it/impronta': '/it/note-legali/', '/it/impronta/': '/it/note-legali/' }

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost')
  if (redirects[pathname]) {
    res.writeHead(301, { Location: redirects[pathname] })
    res.end()
    return
  }
  const file = await resolveFile(pathname)
  try {
    if (!file) throw new Error('not found')
    const body = await readFile(file)
    // Mirrors public/.htaccess: the extensionless /og/<slug> cards are PNG files.
    const type = /^\/og\/[^/.]+\/?$/.test(pathname) ? 'image/png' : types[extname(file)] || 'application/octet-stream'
    res.writeHead(200, { 'Content-Type': type })
    res.end(body)
  } catch {
    // Mirrors public/it/.htaccess: missing /it/* URLs get the Italian 404 page, still with status 404.
    const errorPage = pathname === '/it' || pathname.startsWith('/it/') ? join(root, 'it', '404', 'index.html') : join(root, '404.html')
    res.writeHead(404, { 'Content-Type': types['.html'] })
    res.end(await readFile(errorPage).catch(() => 'Not found'))
  }
}).listen(port, () => console.log(`Serving ${root} on http://localhost:${port}`))
