import { test } from '@playwright/test'
import assert from 'node:assert/strict'
import { findMenuTrail, menuTrailBreadcrumbs, findActiveMenuIndex, menuPathBreadcrumbs, groupBreadcrumbs } from '../../../portal/app/utils/nav-active.ts'
import { resolvePageRefs, expandGroupPagesMenus, type PortalPageEntry } from '../../../portal/app/utils/page-refs.ts'
import type { MenuItem } from '../../../api/types/portal/index.ts'

const page = (_id: string, slug: string, extra: Record<string, unknown> = {}): MenuItem =>
  ({ type: 'generic', pageRef: { _id, slug, title: slug }, ...extra }) as unknown as MenuItem
const legacy = (slug: string): MenuItem => ({ type: 'generic', pageRef: { slug, title: slug } }) as unknown as MenuItem
const submenu = (title: string, children: MenuItem[], headerPage?: { _id: string, slug: string, title: string }): MenuItem =>
  ({ type: 'submenu', title, children, ...(headerPage ? { headerPage } : {}) }) as unknown as MenuItem

const menu = [
  { type: 'standard', subtype: 'home' } as unknown as MenuItem,
  page('p1', 'presentation'),
  submenu('Indicators', [page('p2', 'water'), page('p3', 'method', { hidden: true }), legacy('air')], { _id: 'p4', slug: 'indicators', title: 'Indicators' }),
  submenu('Topics', [page('p2', 'water')])
]

test.describe('breadcrumb from the menu', () => {
  test('a page of a submenu: the submenu title links to its header page', () => {
    const trail = findMenuTrail(menu, { pageId: 'p2', path: '/pages/water' })
    assert.deepEqual(menuTrailBreadcrumbs(trail!), [{ title: 'Indicators', to: '/pages/indicators' }])
  })

  test('the first occurrence wins when a page is in the menu twice', () => {
    assert.equal((findMenuTrail(menu, { pageId: 'p2', path: '/pages/water' })![0] as { title: string }).title, 'Indicators')
  })

  test('a hidden entry keeps its place in the tree', () => {
    assert.equal(findMenuTrail(menu, { pageId: 'p3', path: '/pages/method' })?.length, 2)
  })

  test('the header page of a submenu sits at the place of the submenu', () => {
    const trail = findMenuTrail(menu, { pageId: 'p4', path: '/pages/indicators' })
    assert.equal(trail?.length, 1)
    assert.deepEqual(menuTrailBreadcrumbs(trail!), [])
  })

  test('a submenu without header page is plain text', () => {
    const trail = findMenuTrail([submenu('Plain', [page('p5', 'x')])], { pageId: 'p5', path: '/pages/x' })
    assert.deepEqual(menuTrailBreadcrumbs(trail!), [{ title: 'Plain' }])
  })

  test('a reference with an id is matched by id only, an older one by path', () => {
    assert.equal(findMenuTrail(menu, { pageId: 'other', path: '/pages/water' }), undefined)
    assert.equal(findMenuTrail(menu, { pageId: 'p9', path: '/pages/air' })?.length, 2)
  })

  test('a page absent from the menu has no trail', () => {
    assert.equal(findMenuTrail(menu, { pageId: 'p9', path: '/pages/elsewhere' }), undefined)
  })

  test('the submenu tab lights up on its header page', () => {
    assert.equal(findActiveMenuIndex(menu, '/pages/indicators'), 2)
  })

  test('a hidden top-level entry lights no tab up', () => {
    const items = [
      { type: 'standard', subtype: 'home' },
      { type: 'generic', pageRef: { _id: 'p9', slug: 'secret', title: 'Secret' }, hidden: true },
      { type: 'generic', pageRef: { _id: 'p8', slug: 'root', title: 'Root' } }
    ] as MenuItem[]
    assert.equal(findActiveMenuIndex(items, '/pages/secret'), undefined)
    assert.equal(findActiveMenuIndex(items, '/pages/secret', '/pages/root'), 2)
  })
})

test.describe('pages of a group outside of the menu', () => {
  const docsMenu = [
    { type: 'standard', subtype: 'home' },
    {
      type: 'submenu',
      title: 'More courses',
      children: [{ type: 'generic', title: 'Visualizations', pageRef: { _id: 'p-apps', slug: 'applications', title: 'All visualization courses' } }]
    }
  ] as MenuItem[]

  test('follow the place of their group root page in the menu', () => {
    assert.deepEqual(menuPathBreadcrumbs(docsMenu, '/pages/applications'), [
      { title: 'More courses' },
      { title: 'Visualizations', to: '/pages/applications' }
    ])
  })

  test('a root page outside of the menu gives the group, linked to it', () => {
    assert.equal(menuPathBreadcrumbs(docsMenu, '/pages/other'), undefined)
    assert.deepEqual(groupBreadcrumbs(docsMenu, { title: 'Courses', rootPage: 'other' }), [{ title: 'Courses', to: '/pages/other' }])
    assert.deepEqual(groupBreadcrumbs(docsMenu, { title: 'Courses' }), [{ title: 'Courses', to: undefined }])
    assert.deepEqual(groupBreadcrumbs(docsMenu, { title: 'Courses', rootPage: 'applications' }).map(item => item.title), ['More courses', 'Visualizations'])
  })
})

test.describe('page references resolved by id', () => {
  const pages = new Map<string, PortalPageEntry>([
    ['p1', { _id: 'p1', type: 'generic', slug: 'new-slug', title: 'New title', group: { _id: 'g', slug: 'articles', title: 'Articles' } }],
    ['p2', { _id: 'p2', type: 'generic', slug: 'no-group', title: 'No group' }]
  ])

  test('a reference gets the current slug, title and group of its page', () => {
    const config = { menu: { children: [{ type: 'generic', pageRef: { _id: 'p1', slug: 'old', title: 'Old' } }] } }
    resolvePageRefs(config, pages)
    assert.deepEqual(config.menu.children[0].pageRef, { _id: 'p1', slug: 'new-slug', title: 'New title', group: { _id: 'g', slug: 'articles', title: 'Articles' } })
  })

  test('a page that left its group loses the stale group of the reference', () => {
    const footer = { links: [{ type: 'generic', pageRef: { _id: 'p2', slug: 'no-group', title: 'x', group: { _id: 'old', slug: 'home', title: 'Home' } } }] }
    resolvePageRefs(footer, pages)
    assert.equal('group' in footer.links[0].pageRef, false)
  })

  test('header pages and nested elements are resolved, unknown or legacy references are kept', () => {
    const elements = [{ type: 'card', children: [{ type: 'button', link: { type: 'generic', pageRef: { _id: 'p2', slug: 'stale', title: 't' } } }] }, { type: 'submenu', headerPage: { _id: 'p1', slug: 'x', title: 'x' } }, { type: 'generic', pageRef: { _id: 'gone', slug: 'kept', title: 'kept' } }, { type: 'generic', pageRef: { slug: 'legacy', title: 'legacy' } }]
    resolvePageRefs(elements, pages)
    assert.equal(elements[0].children![0].link.pageRef.slug, 'no-group')
    assert.equal(elements[1].headerPage!.slug, 'new-slug')
    assert.equal(elements[2].pageRef!.slug, 'kept')
    assert.equal(elements[3].pageRef!.slug, 'legacy')
  })
})

test.describe('pages of a group in the menu', () => {
  const group = { _id: 'g1', slug: 'articles', title: 'Articles' }
  const entries = new Map<string, PortalPageEntry>([
    ['a', { _id: 'a', type: 'generic', slug: 'a', title: 'Bravo', group, date: '2026-01-02' }],
    ['b', { _id: 'b', type: 'generic', slug: 'b', title: 'Alpha', group, date: '2026-01-01' }],
    ['c', { _id: 'c', type: 'generic', slug: 'c', title: 'Other' }]
  ])

  test('becomes a submenu of the group pages, sorted and capped', () => {
    const items: Record<string, unknown>[] = [{ type: 'group-pages', title: 'News', group: { _id: 'g1' }, sort: 'date', max: 1 }]
    expandGroupPagesMenus(items, entries)
    assert.deepEqual(items, [{ title: 'News', type: 'submenu', group: { _id: 'g1' }, children: [{ type: 'generic', pageRef: { _id: 'a', slug: 'a', title: 'Bravo', group } }] }])
  })

  test('without any page, links to its header page or is left out', () => {
    const headerPage = { _id: 'c', slug: 'c', title: 'Other' }
    const items: Record<string, unknown>[] = [
      { type: 'group-pages', title: 'Empty', group: { _id: 'g2' }, headerPage },
      { type: 'group-pages', title: 'Gone', group: { _id: 'g2' } }
    ]
    expandGroupPagesMenus(items, entries)
    assert.deepEqual(items, [{ title: 'Empty', type: 'generic', pageRef: headerPage }])
  })
})

test.describe('pages of a group beyond the max count of their menu entry', () => {
  const group = { _id: 'g1', slug: 'articles', title: 'Articles' }
  const entries = new Map<string, PortalPageEntry>([
    ['a', { _id: 'a', type: 'generic', slug: 'a', title: 'Alpha', group }],
    ['b', { _id: 'b', type: 'generic', slug: 'b', title: 'Bravo', group }],
    ['h', { _id: 'h', type: 'generic', slug: 'all-articles', title: 'All articles' }]
  ])
  const expanded = (items: Record<string, unknown>[]) => {
    expandGroupPagesMenus(items, entries)
    return items as unknown as MenuItem[]
  }
  const target = { pageId: 'b', path: '/pages-articles/b', groupId: 'g1' }

  test('keep their breadcrumb through the entry', () => {
    const menu = expanded([
      { type: 'standard', subtype: 'home' },
      { type: 'group-pages', title: 'Articles', group: { _id: 'g1' }, max: 1, headerPage: { _id: 'h', slug: 'all-articles', title: 'All articles' } }
    ])
    const trail = findMenuTrail(menu, target)
    assert.equal(trail?.length, 2)
    assert.deepEqual(menuTrailBreadcrumbs(trail!), [{ title: 'Articles', to: '/pages/all-articles' }])
  })

  test('an explicit entry of the page wins, even after the group entry', () => {
    const menu = expanded([
      { type: 'group-pages', title: 'Articles', group: { _id: 'g1' }, max: 1 },
      { type: 'submenu', title: 'Featured', children: [{ type: 'generic', pageRef: { _id: 'b', slug: 'b', title: 'Bravo' } }] }
    ])
    assert.deepEqual(menuTrailBreadcrumbs(findMenuTrail(menu, target)!), [{ title: 'Featured' }])
  })

  test('the first group entry wins, a page of another group is not matched', () => {
    const menu = expanded([
      { type: 'submenu', title: 'More', children: [{ type: 'group-pages', title: 'Nested', group: { _id: 'g1' }, max: 1 }] },
      { type: 'group-pages', title: 'Articles', group: { _id: 'g1' }, max: 1 }
    ])
    assert.deepEqual(menuTrailBreadcrumbs(findMenuTrail(menu, target)!), [{ title: 'More' }, { title: 'Nested' }])
    assert.equal(findMenuTrail(menu, { ...target, groupId: 'other' }), undefined)
  })

  test('light the tab of the entry up', () => {
    const menu = expanded([
      { type: 'standard', subtype: 'home' },
      { type: 'group-pages', title: 'Articles', group: { _id: 'g1' }, max: 1 },
      { type: 'generic', pageRef: { _id: 'b', slug: 'b', title: 'Bravo', group } }
    ])
    assert.equal(findActiveMenuIndex(menu, '/pages-articles/b', undefined, 'g1'), 2)
    assert.equal(findActiveMenuIndex(menu.slice(0, 2), '/pages-articles/b'), undefined)
    assert.equal(findActiveMenuIndex(menu.slice(0, 2), '/pages-articles/b', undefined, 'g1'), 1)
  })
})
