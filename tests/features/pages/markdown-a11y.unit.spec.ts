import { test } from '@playwright/test'
import assert from 'node:assert/strict'
import { renderMarkdown } from '../../../shared/markdown/index.ts'

test.describe('renderMarkdown accessibility', () => {
  test('a code block can be focused to scroll it with the keyboard', () => {
    assert.match(renderMarkdown('```\nconst a = 1\n```'), /<pre tabindex="0">/)
  })

  test('table header cells are column headers', () => {
    const html = renderMarkdown('| Question | Réponse |\n| --- | --- |\n| a | b |')
    assert.deepEqual([...html.matchAll(/<th\b[^>]*>/g)].map(m => m[0]), ['<th scope="col">', '<th scope="col">'])
    assert.doesNotMatch(html, /<td[^>]*scope/)
  })
})
