import type { H3Event } from 'h3'
import log from '@data-fair/lib-node/log.js'
import { startObserver, stopObserver } from '@data-fair/lib-node/observer.js'

// same line as https://github.com/data-fair/lib/blob/main/packages/express/error-handler.ts
const logServerError = (event: H3Event, status: number, err?: unknown) => {
  event.context.serverErrorLogged = true
  // no query string, it can carry secrets
  const url = event.path.replace(/\?.*$/, '')
  log.error('failure while serving http request', {
    code: 'http',
    err,
    status,
    host: getHeader(event, 'x-forwarded-host'),
    method: event.method,
    url: url.length > 1000 ? url.slice(0, 1000) + '…' : url
  })
}

export default defineNitroPlugin(async (nitroApp) => {
  // the dev server reloads this plugin on server changes and would bind the port again
  if (import.meta.dev) return
  await startObserver()
  nitroApp.hooks.hook('close', stopObserver)

  // a thrown error never reaches afterResponse
  nitroApp.hooks.hook('error', (err, { event }) => {
    const status = (err as { statusCode?: number }).statusCode ?? 500
    if (event && status >= 500) logServerError(event, status, err)
  })

  // a page whose data fetch fails renders page-error with a 5xx status without throwing
  nitroApp.hooks.hook('afterResponse', (event) => {
    const status = getResponseStatus(event)
    if (status < 500 || event.context.serverErrorLogged) return
    logServerError(event, status)
  })
})
