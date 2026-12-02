import { test as base, expect } from '@playwright/test'
import { loginFixtures, type GoToWithAuth } from '@data-fair/lib-node/playwright-login.js'
import { readFile } from 'node:fs/promises'
import { devLogFile } from '../support/dev-logs.ts'

/**
 * The `test` of every api and e2e spec (tests/fixtures/portal.ts extends it for the portal).
 */

const baseUrl = `http://${process.env.DEV_HOST}:${process.env.NGINX_PORT}`

// the last lines of a dev process log (dev/logs/<name>.log written by `npm run dev`, see devLogFile), or a note
const paneLogs = async (pane: 'api' | 'ui' | 'portal') => {
  const file = devLogFile(pane)
  const content = await readFile(file, 'utf8').catch(() => '')
  return content ? content.split('\n').slice(-200).join('\n') : `no logs in ${file}: start the environment with "npm run dev"`
}

/**
 * - `goToWithAuth(url, user, opts?)` and the `page` override (French, cache bypass, no session
 *   keepalive): the shared login of @data-fair/lib-node, an API login cached per worker.
 * - on a failure, the api, ui and portal pane logs are attached to the report and the trace.
 */
export const test = base.extend<{
  goToWithAuth: GoToWithAuth,
  diagnostics: void
}>({
  ...loginFixtures({ baseUrl, redirect: `${baseUrl}/portals-manager/`, lang: 'fr' }),

  // eslint-disable-next-line no-empty-pattern -- playwright requires a destructuring pattern here
  diagnostics: [async ({}, use, testInfo) => {
    await use()
    if (testInfo.status === testInfo.expectedStatus) return
    for (const pane of ['api', 'ui', 'portal'] as const) {
      await testInfo.attach(`${pane}.log`, { body: await paneLogs(pane), contentType: 'text/plain' })
    }
  }, { auto: true }]
})

export { expect }
