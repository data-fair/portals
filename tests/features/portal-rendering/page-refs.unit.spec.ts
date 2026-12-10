import { test } from '@playwright/test'
import assert from 'node:assert/strict'
import { dropMissingMenuPages, expandGroupPagesMenus, type PortalPageEntry } from '../../../portal/app/utils/page-refs.ts'

const pages = new Map<string, PortalPageEntry>([
  ['p1', { _id: 'p1', type: 'generic', slug: 'one', title: 'One' }],
  ['n1', { _id: 'n1', type: 'news', slug: 'news-one', title: 'News one' }]
])

test.describe('menu entries pointing to no page', () => {
  test('an entry whose page id matches no page is left out, one without id is kept', () => {
    const items: Record<string, unknown>[] = [
      { type: 'standard', subtype: 'home' },
      { type: 'generic', pageRef: { _id: 'p1', slug: 'one', title: 'One' } },
      { type: 'generic', pageRef: { _id: 'gone', slug: 'gone', title: 'Gone' }, hidden: true },
      { type: 'news', pageRef: { _id: 'gone-news', slug: 'gone-news', title: 'Gone' } },
      { type: 'event', pageRef: { _id: 'gone-event', slug: 'gone-event', title: 'Gone' } },
      { type: 'generic', pageRef: { slug: 'legacy', title: 'Legacy' } },
      { type: 'external', href: 'https://example.com', title: 'Ext' }
    ]
    dropMissingMenuPages(items, pages)
    assert.deepEqual(items.map(item => (item.pageRef as { slug?: string } | undefined)?.slug ?? item.type), ['standard', 'one', 'legacy', 'external'])
  })

  test('a missing header page is removed from its submenu, the submenu stays', () => {
    const items: Record<string, unknown>[] = [
      { type: 'submenu', title: 'S', headerPage: { _id: 'gone', slug: 'gone', title: 'Gone' }, children: [{ type: 'generic', pageRef: { _id: 'p1', slug: 'one', title: 'One' } }] },
      { type: 'submenu', title: 'Legacy header', headerPage: { slug: 'legacy', title: 'Legacy' }, children: [] }
    ]
    dropMissingMenuPages(items, pages)
    assert.deepEqual(items, [
      { type: 'submenu', title: 'S', children: [{ type: 'generic', pageRef: { _id: 'p1', slug: 'one', title: 'One' } }] },
      { type: 'submenu', title: 'Legacy header', headerPage: { slug: 'legacy', title: 'Legacy' }, children: [] }
    ])
  })

  test('a submenu emptied by the filter is removed, one already empty is kept', () => {
    const items: Record<string, unknown>[] = [
      { type: 'submenu', title: 'Emptied', children: [{ type: 'generic', pageRef: { _id: 'gone', slug: 'gone', title: 'Gone' } }] },
      { type: 'submenu', title: 'Header gone', headerPage: { _id: 'gone', slug: 'gone', title: 'Gone' }, children: [] },
      { type: 'submenu', title: 'Empty in config', children: [] },
      { type: 'submenu', title: 'Header kept', headerPage: { _id: 'p1', slug: 'one', title: 'One' }, children: [{ type: 'news', pageRef: { _id: 'gone', slug: 'gone', title: 'Gone' } }] }
    ]
    dropMissingMenuPages(items, pages)
    assert.deepEqual(items.map(item => item.title), ['Empty in config', 'Header kept'])
    assert.deepEqual(items[1]!.children, [])
  })

  test('a "pages of a group" entry loses a missing header page, then collapses as before', () => {
    const items: Record<string, unknown>[] = [
      { type: 'group-pages', title: 'Articles', group: { _id: 'none' }, headerPage: { _id: 'gone', slug: 'gone', title: 'Gone' } }
    ]
    dropMissingMenuPages(items, pages)
    assert.equal('headerPage' in items[0]!, false)
    expandGroupPagesMenus(items, pages)
    assert.deepEqual(items, [])
  })
})
