// Reads the parts of netlify.toml the local production server needs: [[redirects]] and
// [[headers]]. Not a TOML parser: it handles the flat `key = "value"` / `key = 200` lines
// this file uses, and throws on anything else inside those tables, so a new construct
// fails loudly instead of being served wrong.
import { readFileSync } from 'node:fs'

export function readNetlifyToml(file) {
  const redirects = []
  const headers = []
  let current = null

  for (const [index, raw] of readFileSync(file, 'utf8').split(/\r?\n/).entries()) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    if (line === '[[redirects]]') {
      current = {}
      redirects.push(current)
      continue
    }
    if (line === '[[headers]]') {
      current = { values: {} }
      headers.push(current)
      continue
    }
    if (line === '[headers.values]' && headers.includes(current)) {
      current = current.values
      continue
    }
    if (line.startsWith('[')) {
      current = null
      continue
    }
    if (!current) continue
    const match = line.match(/^([A-Za-z0-9_-]+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|(\d+)|(true|false))$/)
    if (!match) throw new Error(`netlify.toml:${index + 1}: can't read "${line}"`)
    const [, key, string, number, boolean] = match
    current[key] = string ?? (number ? Number(number) : boolean === 'true')
  }
  return { redirects, headers }
}

// Netlify's path patterns: an exact path, or one ending in /* (the bare prefix matches too).
export function matchesPattern(pattern, pathname) {
  if (!pattern.endsWith('/*')) return pattern === pathname
  const prefix = pattern.slice(0, -2)
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}
