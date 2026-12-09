import { test } from '@playwright/test'
import assert from 'node:assert/strict'
import { isContentRestricted, isContentUnavailable } from '../../../portal/app/utils/content-unavailable.ts'

test.describe('content unavailable detection', () => {
  test('no error means the content is available', () => {
    assert.equal(isContentUnavailable(null), false)
    assert.equal(isContentUnavailable(undefined), false)
  })

  test('a network error or timeout has no status code and means unavailable', () => {
    assert.equal(isContentUnavailable({}), true)
    assert.equal(isContentUnavailable({ statusCode: undefined }), true)
  })

  test('server errors mean unavailable', () => {
    assert.equal(isContentUnavailable({ statusCode: 500 }), true)
    assert.equal(isContentUnavailable({ statusCode: 502 }), true)
    assert.equal(isContentUnavailable({ statusCode: 503 }), true)
  })

  test('client errors are legitimate answers, not an outage', () => {
    assert.equal(isContentUnavailable({ statusCode: 401 }), false)
    assert.equal(isContentUnavailable({ statusCode: 403 }), false)
    assert.equal(isContentUnavailable({ statusCode: 404 }), false)
  })
})

test.describe('content restricted detection', () => {
  test('401 and 403 mean the visitor may not read the content', () => {
    assert.equal(isContentRestricted({ statusCode: 401 }), true)
    assert.equal(isContentRestricted({ statusCode: 403 }), true)
  })

  test('no error, other client errors and outages are not restrictions', () => {
    assert.equal(isContentRestricted(null), false)
    assert.equal(isContentRestricted(undefined), false)
    assert.equal(isContentRestricted({}), false)
    assert.equal(isContentRestricted({ statusCode: 404 }), false)
    assert.equal(isContentRestricted({ statusCode: 500 }), false)
  })
})
