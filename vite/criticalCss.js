// The part of the stylesheet a prerendered page needs for its first paint. It goes inline in
// that page's HTML, so the text shows as soon as the HTML arrives instead of after 160 KB of
// CSS. The whole stylesheet still loads, from the end of <body>, and main.jsx waits for it before React starts.
//
// A rule stays if every class, id, tag and attribute it names is somewhere in the page. That
// keeps some rules the page doesn't need, and shouldn't drop one it does: a browser test
// compares the page before and after the stylesheet arrives (tests/e2e/pages.spec.js).
// The input is the build's own CSS, so it's minified and has no comments.

// Added by the inline script in index.html: the theme on <html>, and the open phone menu.
const ADDED_LATER = { class: ['dark', 'menu-open'], attribute: ['data-initial-theme'] }
// States nobody can reach before the stylesheet arrives.
const UNREACHABLE = /:(hover|active|focus|focus-visible|focus-within)(?![\w-])/
const NAME = String.raw`(?:\\[0-9a-f]{1,6} ?|\\.|[\w-]|[^\x00-\x7f])+`

const unescapeCss = (name) => name.replace(/\\([0-9a-f]{1,6}) ?|\\(.)/gi, (_, hex, char) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : char))
const ENTITIES = { '&amp;': '&', '&gt;': '>', '&lt;': '<', '&quot;': '"', '&#x27;': "'" }

// Every class, id, tag and attribute in a page's HTML.
export function namesIn(html) {
  const names = { class: new Set(ADDED_LATER.class), id: new Set(), tag: new Set(), attribute: new Set(ADDED_LATER.attribute) }
  for (const [, tag, attributes] of html.matchAll(/<([a-z][\w-]*)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*\/?>/gi)) {
    names.tag.add(tag.toLowerCase())
    for (const [, name, value = ''] of attributes.matchAll(/([^\s=]+)(?:="([^"]*)")?/g)) {
      names.attribute.add(name.toLowerCase())
      if (name === 'id') names.id.add(value)
      if (name === 'class') for (const one of value.replace(/&[^;]+;/g, (entity) => ENTITIES[entity] ?? entity).split(/\s+/)) names.class.add(one)
    }
  }
  return names
}

// Splits at `separator` wherever it isn't inside brackets, a string or an escape.
function split(text, separator) {
  const parts = []
  let depth = 0
  let quote = ''
  let start = 0
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (char === '\\') i++
    else if (quote) quote = char === quote ? '' : quote
    else if (char === '"' || char === "'") quote = char
    else if ('([{'.includes(char)) depth++
    else if (')]}'.includes(char)) depth--
    else if (char === separator && !depth) {
      parts.push(text.slice(start, i))
      start = i + 1
    }
  }
  parts.push(text.slice(start))
  return parts
}

// [prelude, body] for each rule; body is undefined for statements such as `@layer a, b`.
function rulesOf(css) {
  const rules = []
  let depth = 0
  let quote = ''
  let start = 0
  let open = 0
  for (let i = 0; i < css.length; i++) {
    const char = css[i]
    if (char === '\\') i++
    else if (quote) quote = char === quote ? '' : quote
    else if (char === '"' || char === "'") quote = char
    else if (char === '{' && depth++ === 0) open = i
    else if (char === '}' && --depth === 0) {
      rules.push([css.slice(start, open).trim(), css.slice(open + 1, i)])
      start = i + 1
    } else if (char === ';' && !depth) {
      rules.push([css.slice(start, i).trim()])
      start = i + 1
    }
  }
  return rules
}

function shows(selector, names) {
  // What :is(), :not() and the like name isn't looked at, which only ever keeps more.
  let plain = selector
  for (let before; before !== plain;) {
    before = plain
    plain = plain.replace(/(?<!\\)\([^()]*(?<!\\)\)/g, '')
  }
  if (UNREACHABLE.test(plain.replace(/\\./g, '_')) || plain.includes('::view-transition')) return false
  const attributes = [...plain.matchAll(/(?<!\\)\[([\w-]+)[^\]]*(?<!\\)\]/g)].map(([, name]) => name.toLowerCase())
  const rest = plain.replace(/(?<!\\)\[[^\]]*(?<!\\)\]/g, '')
  const named = (mark) => [...rest.matchAll(new RegExp(`(?<!\\\\)${mark}(${NAME})`, 'gi'))].map(([, name]) => unescapeCss(name))
  const tags = [...rest.matchAll(/(?:^|[\s>+~])([a-z][\w-]*)/gi)].map(([, tag]) => tag.toLowerCase())
  return attributes.every((name) => names.attribute.has(name))
    && named('\\.').every((name) => names.class.has(name))
    && named('#').every((name) => names.id.has(name))
    && tags.every((tag) => names.tag.has(tag))
}

function keep(css, names) {
  return rulesOf(css).map(([prelude, body]) => {
    if (body === undefined) return `${prelude};`
    if (/^@(media|supports|layer|container)\b/.test(prelude)) {
      const inside = keep(body, names)
      // An empty layer still sets the layers' order.
      return inside || prelude.startsWith('@layer') ? `${prelude}{${inside}}` : ''
    }
    if (prelude.startsWith('@')) return `${prelude}{${body}}`
    const selectors = split(prelude, ',').filter((selector) => shows(selector, names))
    return selectors.length ? `${selectors.join()}{${body}}` : ''
  }).join('')
}

export function criticalCss(css, html) {
  const kept = keep(css, namesIn(html))
  // Animations that none of the remaining rules play.
  const styles = kept.replace(/@keyframes [^{]+\{(?:[^{}]*\{[^{}]*\})*\}/g, '')
  return kept.replace(/@keyframes ([^{]+)\{(?:[^{}]*\{[^{}]*\})*\}/g, (rule, name) =>
    new RegExp(`(?<![\\w-])${name.trim()}(?![\\w-])`).test(styles) ? rule : '')
}

// Puts what the page's first paint needs inline, and its stylesheet at the end of <body>.
export function inlineCriticalCss(html, readAsset) {
  const link = html.match(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/)
  if (!link) throw new Error('The built page has no stylesheet to take its first paint from')
  const css = criticalCss(readAsset(link[1]), html)
  return html
    .replace(link[0], () => `<style>${css}</style>`)
    .replace('</body>', () => `  ${link[0]}\n  </body>`)
}
