import { test } from '@playwright/test'
import assert from 'node:assert/strict'
import { fillPageRefIds, rootPagesAsHeaderPages, pageIdsIndex } from '../../../upgrade/2.38.0/page-refs-by-id.ts'

const ids: Record<string, string> = { 'generic:about': 'p1', 'news:launch': 'p2', 'generic:water': 'p3', 'generic:indicators': 'p4' }
const resolve = ({ type, slug }: { type: string, slug: string }) => ids[`${type}:${slug}`]

const portalConfig = (): any => ({
  menu: {
    children: [
      { type: 'generic', pageRef: { slug: 'about', title: 'About' } },
      {
        type: 'submenu',
        title: 'Indicators',
        children: [
          { type: 'generic', pageRef: { slug: 'indicators', title: 'Indicators' } },
          { type: 'generic', pageRef: { slug: 'water', title: 'Water', group: { _id: 'g1', slug: 'ind', title: 'Ind' } } }
        ]
      },
      { type: 'news', pageRef: { slug: 'launch', title: 'Launch' } },
      { type: 'generic', pageRef: { slug: 'gone', title: 'Gone' } }
    ]
  },
  footer: { links: [{ type: 'generic', pageRef: { slug: 'about', title: 'About' } }, { type: 'external', href: 'https://example.com' }] }
})

test.describe('page references by id migration', () => {
  test('fills the ids it can resolve, everywhere, and reports the others', () => {
    const config = portalConfig()
    const unresolved: { type: string, slug: string }[] = []
    assert.equal(fillPageRefIds(config, resolve, unresolved), true)
    assert.equal(config.menu.children[0].pageRef?._id, 'p1')
    assert.equal((config.menu.children[1] as any).children[1].pageRef._id, 'p3')
    assert.equal(config.menu.children[2].pageRef?._id, 'p2')
    assert.equal(config.footer.links[0].pageRef?._id, 'p1')
    assert.equal(config.menu.children[3].pageRef?._id, undefined)
    assert.deepEqual(unresolved, [{ type: 'generic', slug: 'gone' }])
  })

  test('a reference is resolved within its own type', () => {
    const config = { elements: [{ type: 'button', link: { type: 'news', pageRef: { slug: 'about' } } }] }
    assert.equal(fillPageRefIds(config, resolve), false)
    assert.equal((config.elements[0].link.pageRef as any)._id, undefined)
  })

  test('a submenu listing a group and its root page gets that root page as header page', () => {
    const config = portalConfig()
    fillPageRefIds(config, resolve)
    assert.equal(rootPagesAsHeaderPages(config, new Map([['g1', 'indicators']])), true)
    const submenu = config.menu.children[1] as any
    assert.deepEqual(submenu.headerPage, { _id: 'p4', slug: 'indicators', title: 'Indicators' })
    assert.deepEqual(submenu.children.map((child: any) => child.pageRef.slug), ['water'], 'the root page is not listed twice')
  })

  test('a root page entry with its own label, icon or settings stays as it is', () => {
    for (const custom of [{ title: 'All indicators' }, { icon: { mdi: { name: 'water' } } }, { target: true }, { hidden: true }]) {
      const config = portalConfig()
      Object.assign(config.menu.children[1].children[0], custom)
      const before = structuredClone(config)
      assert.equal(rootPagesAsHeaderPages(config, new Map([['g1', 'indicators']])), false)
      assert.deepEqual(config, before)
    }
    const config = portalConfig()
    config.menu.children[1].children[0].title = 'Indicators'
    assert.equal(rootPagesAsHeaderPages(config, new Map([['g1', 'indicators']])), true, 'a label equal to the page title is not lost')
  })

  test('nothing to do without the root page in the submenu', () => {
    const config = portalConfig()
    assert.equal(rootPagesAsHeaderPages(config, new Map([['g1', 'other']])), false)
    assert.equal(rootPagesAsHeaderPages(config, new Map([['g2', 'indicators']])), false)
  })

  test('a second run changes nothing', () => {
    const config = portalConfig()
    const rootPages = new Map([['g1', 'indicators']])
    rootPagesAsHeaderPages(config, rootPages)
    fillPageRefIds(config, resolve)
    const once = structuredClone(config)
    assert.equal(rootPagesAsHeaderPages(config, rootPages), false)
    assert.equal(fillPageRefIds(config, resolve), false)
    assert.deepEqual(config, once)
  })

  test('a draft slug never takes the place of another page published under it', () => {
    const owner = { type: 'organization', id: 'o' }
    const pages = [
      { _id: 'published', type: 'generic', owner, config: { genericMetadata: { slug: 'x' } }, draftConfig: { genericMetadata: { slug: 'x' } } },
      { _id: 'draft', type: 'generic', owner, config: { genericMetadata: { slug: 'y' } }, draftConfig: { genericMetadata: { slug: 'x' } } }
    ]
    for (const order of [pages, [...pages].reverse()]) {
      const index = pageIdsIndex(order)
      assert.equal(index.get('organization:o:generic:x'), 'published')
      assert.equal(index.get('organization:o:generic:y'), 'draft')
    }
  })
})
