import { test } from '@playwright/test'
import assert from 'node:assert/strict'
import { findPageInMenu, type MenuPage } from '../../../api/src/portals/operations.ts'
import { nextPreviousSlugs } from '../../../api/src/pages/operations.ts'

const article: MenuPage = { _id: 'a1', type: 'generic', slug: 'article', group: { _id: 'g' } }
const menu = () => [
  { type: 'standard', subtype: 'home' },
  { type: 'submenu', title: 'Reading', children: [{ type: 'generic', pageRef: { slug: 'article', title: 'Old copy' } }], headerPage: { _id: 'a1', slug: 'article', title: 'Article' } }
] as any[]

test.describe('menu entries of a page', () => {
  test('finds the entries, legacy references included, and the header pages', () => {
    assert.deepEqual(findPageInMenu(menu(), article), [
      { submenu: 'Reading', hidden: false, header: true },
      { submenu: 'Reading', title: undefined, hidden: false }
    ])
  })

  test('a page listed by the « pages of a group » entry of its group is reported as such', () => {
    const items = [{ type: 'group-pages', title: 'News', group: { _id: 'g' } }, { type: 'group-pages', title: 'Other', group: { _id: 'h' } }] as any[]
    assert.deepEqual(findPageInMenu(items, article), [{ submenu: 'News', hidden: false, groupPages: true }])
  })

  test('the header page of a « pages of a group » entry is reported', () => {
    const items = [{ type: 'group-pages', title: 'News', group: { _id: 'h' }, headerPage: { _id: 'a1', slug: 'article', title: 'Article' } }] as any[]
    assert.deepEqual(findPageInMenu(items, article), [{ submenu: 'News', hidden: false, header: true }])
  })

  test('the entries of a hidden submenu are hidden', () => {
    const [, reading] = menu()
    assert.deepEqual(findPageInMenu([{ ...reading, hidden: true }], article).map(placement => placement.hidden), [true, true])
  })
})

test.describe('former paths of a page', () => {
  test('a published slug change keeps the former slug, never the current one', () => {
    const page = { type: 'generic' as const, config: { genericMetadata: { slug: 'b' } }, previousSlugs: ['a'] } as any
    assert.deepEqual(nextPreviousSlugs(page, { genericMetadata: { slug: 'c' } } as any), ['a', 'b'])
    assert.deepEqual(nextPreviousSlugs(page, { genericMetadata: { slug: 'a' } } as any), ['b'])
    assert.equal(nextPreviousSlugs(page, { genericMetadata: { slug: 'b' } } as any), undefined)
  })
})
