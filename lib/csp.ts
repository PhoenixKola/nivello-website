// Content-Security-Policy, delivered as a <meta> tag in each root layout so it covers exactly the Nivello
// pages: the shared web root also hosts sibling apps, which a server-wide header would reach.
// The static export has no per-request nonce, so Next's inline bootstrap scripts need 'unsafe-inline';
// the policy still blocks third-party scripts, plugins, foreign form targets and <base> hijacking.
// frame-ancestors cannot be set from a meta tag and stays in public/.htaccess.

const common = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'"
]

export const PUBLIC_CSP = [...common, "connect-src 'self' https://formspree.io", "form-action 'self' https://formspree.io"].join('; ')

export const ADMIN_CSP = [...common, "connect-src 'self'", "form-action 'self'"].join('; ')
