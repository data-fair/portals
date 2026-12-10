import { test } from '@playwright/test'
import assert from 'node:assert/strict'
import { nextOrigin, resourceOf } from '../../../portal/app/utils/resource-origin.ts'

test.describe('origin of a resource page', () => {
  test('the resource of a path, its views included', () => {
    assert.equal(resourceOf('/datasets/abc'), '/datasets/abc')
    assert.equal(resourceOf('/datasets/abc/table?cols=a#top'), '/datasets/abc')
    assert.equal(resourceOf('/applications/viz/full'), '/applications/viz')
    for (const path of ['/', '/datasets', '/datasets?q=eau', '/pages/water', '/applications']) {
      assert.equal(resourceOf(path), undefined, path)
    }
  })

  test('a page that is not a resource becomes the origin, with its query', () => {
    assert.deepEqual(nextOrigin('/datasets/abc', '/pages/water', null, 'Water'), { path: '/pages/water', title: 'Water' })
    assert.deepEqual(nextOrigin('/applications/viz/full', '/datasets?q=eau', null, 'Datasets'), { path: '/datasets?q=eau', title: 'Datasets' })
  })

  test('no origin from home, from a page without a title, or to a page that is not a resource', () => {
    assert.equal(nextOrigin('/datasets/abc', '/', null, 'Home'), null)
    assert.equal(nextOrigin('/datasets/abc', '/pages/water', null, undefined), null)
    assert.equal(nextOrigin('/pages/water', '/datasets', null, 'Datasets'), null)
  })

  test('the origin goes along to the views of the same resource and back, another resource drops it', () => {
    const origin = { path: '/pages/water', title: 'Water' }
    assert.deepEqual(nextOrigin('/datasets/abc/table', '/datasets/abc', origin, 'Dataset abc'), origin)
    assert.deepEqual(nextOrigin('/datasets/abc', '/datasets/abc/map?zoom=3', origin, 'Map'), origin)
    assert.equal(nextOrigin('/datasets/abc/table', '/datasets/abc', null, 'Dataset abc'), null)
    assert.equal(nextOrigin('/datasets/other', '/datasets/abc', origin, 'Dataset abc'), null)
    assert.equal(nextOrigin('/applications/viz', '/datasets/abc', origin, 'Dataset abc'), null)
  })
})
