import { existsSync } from 'node:fs'
import { expect, it } from 'vitest'
import { SPEC_RULES, specsFor } from '../../scripts/lib/changed.js'

it('names only browser specs that exist', () => {
  const specs = [...new Set(SPEC_RULES.flatMap(([, names]) => names))]
  expect(specs.filter((spec) => !existsSync(`tests/e2e/${spec}.spec.js`))).toEqual([])
})

it.each([
  ['a file no rule names runs everything', ['src/posts/a.mdx', 'src/App.jsx'], null],
  ['several areas add up', ['src/pages/AboutPage.jsx', 'src/data/projects.js'], ['a11y', 'layout', 'mobile', 'pages', 'projects']],
  ['a changed spec runs itself', ['tests/e2e/room.spec.js'], ['room']],
  ['docs, unit tests and functions run none', ['README.md', 'tests/unit/a.test.js', 'netlify/lib/steam.js'], []],
])('%s', (_, files, specs) => {
  expect(specsFor(files)).toEqual(specs)
})
