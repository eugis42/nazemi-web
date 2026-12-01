/**
 * Apache sometimes leaves a stale X-Forwarded-Host (e.g. "novy.nazemi.cz, nazemi.cz").
 * Next Server Actions + Payload CSRF compare that to Origin → 403/500 on admin saves.
 * Prefer Host (vhost) as the single forwarded host.
 */
const http = require('http')

const origEmit = http.Server.prototype.emit
http.Server.prototype.emit = function (event, ...args) {
  if (event === 'request') {
    const req = args[0]
    const host = typeof req.headers.host === 'string' ? req.headers.host.split(':')[0] : null
    const xfh = req.headers['x-forwarded-host']
    if (host && typeof xfh === 'string') {
      const first = xfh.split(',')[0].trim().split(':')[0]
      if (first !== host) {
        req.headers['x-forwarded-host'] = host
      }
    } else if (host && !xfh) {
      req.headers['x-forwarded-host'] = host
    }
  }
  return origEmit.apply(this, [event, ...args])
}
