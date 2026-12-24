// Images for src/posts/making-a-codebase-agent-friendly.mdx. Imported (not public/) so Vite
// fingerprints them; only this post's chunk references this module. width/height are CSS
// pixels, used to reserve space before the image loads and to size the zoomed view.
// Diagrams come in light and dark variants (the SVG's own .light/.dark class), because
// an <img> SVG would otherwise follow the OS color scheme, not the site's .dark toggle.
import ownDraftOrderLight from './04-own-draft-order-light.svg'
import ownDraftOrderDark from './04-own-draft-order-dark.svg'
import pairLongNamesAfter from './pair-long-names-after.webp'
import pairLongNamesBefore from './pair-long-names-before.webp'
import pairSuggestionsAfter from './pair-suggestions-after.webp'
import pairSuggestionsBefore from './pair-suggestions-before.webp'

export const diagrams = {
  ownDraftOrder: { light: ownDraftOrderLight, dark: ownDraftOrderDark, width: 1200, height: 636 },
}

export const screens = {
  pairLongNamesAfter: { src: pairLongNamesAfter, width: 360, height: 330 },
  pairLongNamesBefore: { src: pairLongNamesBefore, width: 360, height: 330 },
  pairSuggestionsAfter: { src: pairSuggestionsAfter, width: 360, height: 350 },
  pairSuggestionsBefore: { src: pairSuggestionsBefore, width: 360, height: 350 },
}
