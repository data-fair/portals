import { test } from '@playwright/test'
import assert from 'node:assert/strict'
import type { PageConfig } from '../../../api/types/page/index.ts'
import { resolvePageAnchors } from '../../../api/src/pages/operations.ts'

const title = (content: string, anchor?: Record<string, any>, titleSize = 'h2') => ({ type: 'title', titleSize, content, anchor })
const pageConfig = (elements: any[]) => ({ title: 'P', elements }) as PageConfig
const slugs = (config: PageConfig) => config.elements.map((e: any) => e.anchor?._slug)

test.describe('resolvePageAnchors', () => {
  test('generates the slug from the title content', async () => {
    const config = pageConfig([title('Mon Ancre', { enabled: true })])
    await resolvePageAnchors(config)
    assert.deepEqual(slugs(config), ['mon-ancre'])
  })

  test('builds the slug from the table of contents label when there is one', async () => {
    const config = pageConfig([title('A long and detailed section title', { enabled: true, label: 'Short' })])
    await resolvePageAnchors(config)
    assert.deepEqual(slugs(config), ['short'])
  })

  test('cuts a long slug on a word boundary', async () => {
    const config = pageConfig([title('Consommation et thermosensibilité annuelles d\'électricité par secteur d\'activité à la maille commune', { enabled: true })])
    await resolvePageAnchors(config)
    assert.deepEqual(slugs(config), ['consommation-et-thermosensibilite-annuelles-delectricite-par'])
  })

  test('deduplicates the slugs in document order', async () => {
    const config = pageConfig([title('Intro', { enabled: true }), title('Intro', { enabled: true })])
    await resolvePageAnchors(config)
    assert.deepEqual(slugs(config), ['intro', 'intro-2'])
  })

  test('a disabled anchor gets no slug, and loses a stale one', async () => {
    const config = pageConfig([title('Plain', { enabled: false, _slug: 'stale' })])
    await resolvePageAnchors(config)
    assert.deepEqual(slugs(config), [undefined])
  })

  test('builds the table of contents from anchored titles, including nested ones, in order', async () => {
    const toc = await resolvePageAnchors(pageConfig([
      title('Introduction', { enabled: true, inToc: true }),
      // an anchored title is not added to the table of contents when inToc is off
      title('Anchor without toc', { enabled: true, inToc: false }, 'h3'),
      title('No anchor', undefined, 'h3'),
      {
        type: 'two-columns',
        disposition: 'equal',
        gutter: 'default',
        children: [title('In a column', { enabled: true, inToc: true }, 'h4')],
        children2: [{ type: 'text', content: 'lorem' }]
      },
      // the label overrides the displayed title in the table of contents
      title('Conclusion', { enabled: true, inToc: true, label: 'The end' })
    ]))
    assert.deepEqual(toc, [
      { id: 'introduction', title: 'Introduction' },
      { id: 'in-a-column', title: 'In a column' },
      { id: 'the-end', title: 'The end' }
    ])
  })

  test('a sourced title keeps the slug of the picked title and points the table of contents to its source', async () => {
    const sourced = (id: string, title: string, label?: string) => ({ type: 'title', titleSize: 'h2', source: 'dataset', dataset: { id, title }, anchor: { enabled: true, label } })
    const config = pageConfig([sourced('ds1', 'Population'), sourced('ds2', 'Logements', 'Habitat')])
    const toc = await resolvePageAnchors(config)
    assert.deepEqual(slugs(config), ['population', 'habitat'])
    // a label is the author's text: it is not resolved from the source
    assert.deepEqual(toc, [
      { id: 'population', title: 'Population', source: 'dataset', sourceId: 'ds1' },
      { id: 'habitat', title: 'Habitat' }
    ])
  })
})
