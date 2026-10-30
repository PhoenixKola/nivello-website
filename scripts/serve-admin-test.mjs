// Local full-stack harness for the admin (Playwright "admin" project, or manual use):
//   mock Google Maps scraper  -> 127.0.0.1:8191
//   mock GitHub Actions API   -> 127.0.0.1:8192 (spawns scripts/lead-discovery-runner.mjs per dispatch)
//   PHP built-in server       -> 127.0.0.1:4175 (private), behind a small front server on 127.0.0.1:4174 that serves ./out
//                                and proxies /admin-api to PHP (run `npm run build` first). PHP's built-in server stalls
//                                browsers that open many parallel connections on Linux, so it never faces them directly.
// Uses a fresh data directory and a random per-run callback secret; nothing touches real GitHub.
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createServer, request as httpRequest } from 'node:http'
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'

const root = resolve('.admin-test')
const dataDir = resolve(root, 'data')
rmSync(root, { recursive: true, force: true })
mkdirSync(dataDir, { recursive: true })

const secret = randomBytes(32).toString('hex')
const token = 'mock-token-' + randomBytes(8).toString('hex')
const ports = { php: 4174, scraper: 8191, github: 8192 }
// A fresh access code per run: nothing in the repository knows it.
const accessCode = 'test-' + randomBytes(9).toString('hex')
// A fresh credentials master key per run, like the one kept in the private secrets file in production.
const credentialsKey = 'base64:' + randomBytes(32).toString('base64')
writeFileSync(resolve(root, 'env.json'), JSON.stringify({ secret, token, dataDir, ports, accessCode }))

const children = []
function start(name, command, args, env) {
  const child = spawn(command, args, { env: { ...process.env, ...env }, stdio: ['ignore', 'inherit', 'inherit'] })
  child.on('exit', code => {
    if (!shuttingDown) {
      console.error(`[admin-stack] ${name} exited (${code})`)
      shutdown(1)
    }
  })
  children.push(child)
}

let shuttingDown = false
function shutdown(code = 0) {
  shuttingDown = true
  for (const child of children) child.kill()
  process.exit(code)
}
process.on('SIGINT', () => shutdown())
process.on('SIGTERM', () => shutdown())

start('scraper', process.execPath, ['scripts/mock-google-maps-scraper.mjs'], { PORT: String(ports.scraper), MOCK_JOB_SECONDS: '1' })
start('github', process.execPath, ['scripts/mock-github-actions.mjs'], {
  PORT: String(ports.github),
  MOCK_GITHUB_TOKEN: token,
  NIVELLO_ADMIN_CALLBACK_SECRET: secret,
  SCRAPER_URL: `http://127.0.0.1:${ports.scraper}`,
  RUNNER_TIME_SCALE: '0.02'
})
start('php', 'php', ['-S', `127.0.0.1:${ports.php + 1}`, '-t', 'out'], {
  NIVELLO_ADMIN_DATA_DIR: dataDir,
  NIVELLO_ADMIN_ACCESS_CODE: accessCode,
  NIVELLO_CREDENTIALS_KEY: credentialsKey,
  NIVELLO_GITHUB_API_BASE: `http://127.0.0.1:${ports.github}`,
  NIVELLO_GITHUB_TOKEN: token,
  NIVELLO_ADMIN_CALLBACK_SECRET: secret,
  NIVELLO_ADMIN_PUBLIC_BASE_URL: `http://127.0.0.1:${ports.php}`,
  NIVELLO_ALLOW_HTTP_CALLBACK: '1',
  NIVELLO_ENRICH_ALLOW_PRIVATE: '1',
  NIVELLO_TEST_TIME_SCALE: '0.02',
  PHP_CLI_SERVER_WORKERS: '4'
})

const outRoot = resolve('out')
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
  '.woff2': 'font/woff2'
}
function staticFile(pathname) {
  try {
    const target = normalize(join(outRoot, decodeURIComponent(pathname)))
    if (!target.startsWith(outRoot)) return null
    const info = statSync(target)
    return info.isDirectory() ? join(target, 'index.html') : target
  } catch {
    return null
  }
}
createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost')
  const file = pathname.startsWith('/admin-api/') ? null : staticFile(pathname)
  if (file && (req.method === 'GET' || req.method === 'HEAD')) {
    try {
      const body = readFileSync(file)
      res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Content-Length': body.length })
      res.end(req.method === 'HEAD' ? undefined : body)
      return
    } catch {
      // fall through to PHP
    }
  }
  // One upstream connection per request so no PHP worker is ever held by an idle keep-alive socket.
  const upstream = httpRequest(
    { host: '127.0.0.1', port: ports.php + 1, path: req.url, method: req.method, headers: { ...req.headers, connection: 'close' }, agent: false },
    response => {
      res.writeHead(response.statusCode ?? 502, response.headers)
      response.pipe(res)
    }
  )
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502)
    res.end()
  })
  req.pipe(upstream)
}).listen(ports.php, '127.0.0.1')
console.log(`[admin-stack] http://127.0.0.1:${ports.php}/admin/`)
