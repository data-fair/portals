import { test } from '@playwright/test'
import assert from 'node:assert/strict'
import { contentPageOf, nextOrigin, parentPageOf, resourceOf } from '../../../portal/app/utils/resource-origin.ts'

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

test.describe('parent page of a full view, from its url', () => {
  test('free pages, news and events', () => {
    assert.deepEqual(contentPageOf('/pages/water'), { type: 'generic', slug: 'water', path: '/pages/water' })
    assert.deepEqual(contentPageOf('/pages-group-1/water'), { type: 'generic', slug: 'water', path: '/pages-group-1/water' })
    assert.deepEqual(contentPageOf('/news/opening'), { type: 'news', slug: 'opening', path: '/news/opening' })
    assert.deepEqual(contentPageOf('/event/fair'), { type: 'event', slug: 'fair', path: '/event/fair' })
  })

  test('carried from the content page, then by its application only', () => {
    const origin = { path: '/pages/water?tab=1', title: 'Water' }
    assert.equal(parentPageOf('/news/opening')?.path, '/news/opening')
    assert.equal(parentPageOf('/applications/viz', origin)?.path, '/pages/water')
    assert.equal(parentPageOf('/datasets/abc', origin), undefined)
    assert.equal(parentPageOf('/applications/viz'), undefined)
  })

  test('anything else is ignored', () => {
    for (const path of [undefined, ['/pages/a', '/pages/b'], '', '/', '/datasets', '/datasets/abc', '/pages', '/pages/..', '/pages/a/b', '/pages/a?b=c', '//evil.com/pages/a', 'https://evil.com/pages/a']) {
      assert.equal(contentPageOf(path), undefined, String(path))
    }
  })
})
