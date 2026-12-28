import { expect, it } from 'vitest'
import { wrap } from '../../src/studio/notebook'

// Ten pixels a letter.
const ctx = { measureText: text => ({ width: text.length * 10 }) }

it('keeps every line of a long title on the page, and says where it was cut', () => {
  expect(wrap(ctx, 'one two three', 80, 3)).toEqual(['one two', 'three'])
  expect(wrap(ctx, 'one two three four five six', 80, 2)).toEqual(['one two', 'three f…'])
  expect(wrap(ctx, 'incomprehensibilities of it', 80, 3)).toEqual(['incompr…', 'of it'])
})
