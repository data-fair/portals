import { test } from '@playwright/test'
import assert from 'node:assert/strict'
import { validateVocabulary } from '@data-fair/openapi-mcp'
import apiDocs, { anyScopeSessionSecurity } from '../../../api/contract/api-docs.ts'
import { scopedOperations, imageOperations, anyScopeRoutes } from '../../../api/src/scopes.ts'

const httpMethods = ['get', 'put', 'post', 'delete', 'patch']
// the any-scope routes of the document that need a session
const sessionAnyScopePaths = ['/fonts']

const operationsOf = (doc: any) => Object.entries<any>(doc.paths).flatMap(([path, item]) =>
  httpMethods.filter(method => item[method]).map(method => ({ path, method, op: item[method] })))

const agentEntries = (op: any): any[] => [op['x-agent'] ?? []].flat()

test.describe('openapi document and the scopes', () => {
  // data-fair's platform merge passes the x-agent keys through, and the mcp server ignores those its
  // openapi-mcp does not know: this document is checked strictly against the openapi-mcp it is written for
  test('the x-agent annotations are all in the openapi-mcp vocabulary', () => {
    const doc: any = apiDocs('en')
    validateVocabulary(doc)
    // the merge takes only the skills of a service's root annotation
    assert.deepEqual(Object.keys(doc['x-agent'] ?? {}).filter(key => key !== 'skills'), [])
  })

  test('every scope required is declared by the oauth2 scheme', () => {
    const doc: any = apiDocs('en')
    const declared = Object.keys(doc.components.securitySchemes.oauth2.flows.clientCredentials.scopes)
    assert.ok(declared.includes('pages:write'))
    assert.ok(declared.includes('all:admin'))
    assert.equal(doc.components.securitySchemes.apiKey, undefined, 'portals accepts no API keys')
    assert.deepEqual(doc.components.securitySchemes.sdCookie, { type: 'apiKey', in: 'cookie', name: 'id_token' })
    const schemes = Object.keys(doc.components.securitySchemes)
    for (const { path, method, op } of operationsOf(doc)) {
      const lists = [op.security, ...agentEntries(op).map(entry => entry.security)].filter(Boolean)
      assert.ok(op.security, `${method} ${path} declares its security`)
      for (const requirement of lists.flat()) {
        for (const [scheme, scopes] of Object.entries<string[]>(requirement)) {
          assert.ok(schemes.includes(scheme), `${method} ${path}: unknown scheme ${scheme}`)
          for (const scope of scopes) assert.ok(declared.includes(scope), `${method} ${path}: undeclared scope ${scope}`)
        }
      }
    }
  })

  test('every scoped, image and any-scope operation is in the document with its operationId', () => {
    const doc: any = apiDocs('en')
    const operations = operationsOf(doc)
    for (const [operationId, { method, path }] of Object.entries({ ...scopedOperations, ...imageOperations })) {
      const found = operations.find(o => o.method === method && o.path === path)
      assert.ok(found, `${method} ${path} is in the document`)
      assert.equal(found.op.operationId, operationId, `${method} ${path}`)
      assert.ok(found.op.security.some((r: any) => r.oauth2), `${operationId} is reachable by a scoped token`)
    }
    for (const { path, method, op } of operations) {
      const known = [...Object.values(scopedOperations), ...Object.values(imageOperations), ...anyScopeRoutes]
        .some(o => o.method === method && o.path === path)
      assert.ok(known, `${method} ${path} is a guarded or any-scope route`)
      if (anyScopeRoutes.some(o => o.method === method && o.path === path)) {
        // public, or a session whatever its scopes (/fonts lists the fonts of the active account)
        if (sessionAnyScopePaths.includes(path)) assert.deepEqual(op.security, anyScopeSessionSecurity, `${method} ${path} needs a session, any scope`)
        else assert.deepEqual(op.security, [], `${method} ${path} is public`)
      }
    }
  })

  test('operationIds are unique', () => {
    const ids = operationsOf(apiDocs('en')).map(o => o.op.operationId)
    assert.ok(ids.every(Boolean), 'every operation has an id')
    assert.equal(new Set(ids).size, ids.length)
  })

  test('the scope descriptions follow the locale', () => {
    const fr: any = apiDocs('fr')
    const en: any = apiDocs()
    assert.deepEqual(fr, en, 'fr is the default locale')
    assert.notEqual(
      apiDocs('en').components.securitySchemes.oauth2.flows.clientCredentials.scopes['pages:read'],
      fr.components.securitySchemes.oauth2.flows.clientCredentials.scopes['pages:read']
    )
  })
})
