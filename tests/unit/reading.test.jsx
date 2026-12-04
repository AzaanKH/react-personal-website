import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { CDN_MAX_AGE, handleReadingRequest, joinNames, READING_QUERY, toReading } from '../../netlify/lib/reading'
import useCurrentRead, { resetCurrentRead, resolveReading } from '../../src/lib/currentRead'
import { BOOKS, CURRENT_READ } from '../../src/data/room'
import StatusCorner from '../../src/components/StatusCorner'

const row = {
  book: {
    title: 'Designing Data-Intensive Applications: The Big Ideas Behind Reliable, Scalable, and Maintainable Systems',
    slug: 'designing-data-intensive-applications',
    pages: 600,
    contributions: [{ author: { name: 'Martin Kleppmann' } }, { author: { name: 'Chris Riccomini' } }],
  },
  edition: { pages: 500 },
  user_book_reads: [{ progress_pages: 210 }],
}

describe('toReading', () => {
  it('uses the edition’s page count for progress and links the book on Hardcover', () => {
    expect(toReading(row)).toEqual({
      title: row.book.title,
      by: 'Martin Kleppmann and Chris Riccomini',
      url: 'https://hardcover.app/books/designing-data-intensive-applications',
      progress: 42,
    })
  })

  it('has no progress without pages or a logged page, and no book without a row', () => {
    expect(toReading({ ...row, edition: null, book: { ...row.book, pages: null } }).progress).toBeNull()
    expect(toReading({ ...row, user_book_reads: [] }).progress).toBeNull()
    expect(toReading({ ...row, user_book_reads: [{ progress_pages: 900 }] }).progress).toBe(100)
    expect(toReading(undefined)).toBeNull()
  })

  it('lists authors only, not translators or other contributors', () => {
    const translated = {
      ...row,
      book: {
        ...row.book,
        contributions: [
          { contribution: 'Author', author: { name: 'Cixin Liu' } },
          { contribution: 'Translator', author: { name: 'Ken Liu' } },
          { contribution: null, author: { name: 'Co Author' } },
        ],
      },
    }
    expect(toReading(translated).by).toBe('Cixin Liu and Co Author')
  })

  it('joins authors like the shelf does', () => {
    expect(joinNames(['A'])).toBe('A')
    expect(joinNames(['A', 'B', 'C'])).toBe('A, B, and C')
  })
})

describe('handleReadingRequest', () => {
  const request = (method = 'GET') => new Request('https://example.com/api/reading?bust=1', { method })
  const ok = (rows) => vi.fn(async () => Response.json({ data: { user_books: rows } }))

  it('asks Hardcover for the latest Currently Reading book and caches the answer on the CDN', async () => {
    const fetchImpl = ok([row])
    const response = await handleReadingRequest(request(), { token: 'abc', userId: '42', fetchImpl })
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.reading.progress).toBe(42)
    expect(response.headers.get('Netlify-CDN-Cache-Control')).toContain(`max-age=${CDN_MAX_AGE}`)
    expect(response.headers.get('Netlify-Vary')).toBe('query=none')

    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('https://api.hardcover.app/v1/graphql')
    expect(init.headers.authorization).toBe('Bearer abc')
    expect(JSON.parse(init.body)).toEqual({ query: READING_QUERY, variables: { userId: 42 } })
  })

  it('keeps a token that already has its scheme', async () => {
    const fetchImpl = ok([row])
    await handleReadingRequest(request(), { token: 'Bearer abc', userId: '42', fetchImpl })
    expect(fetchImpl.mock.calls[0][1].headers.authorization).toBe('Bearer abc')
  })

  it('answers null when nothing is marked Currently Reading', async () => {
    const response = await handleReadingRequest(request(), { token: 'abc', userId: '42', fetchImpl: ok([]) })
    expect(await response.json()).toMatchObject({ reading: null })
  })

  it('reports a missing setup, an upstream error, or GraphQL errors, each cached briefly', async () => {
    const unset = await handleReadingRequest(request(), { token: '', userId: '42', fetchImpl: ok([row]) })
    expect(unset.status).toBe(503)

    const expired = await handleReadingRequest(request(), {
      token: 'abc', userId: '42', fetchImpl: vi.fn(async () => Response.json({ error: 'invalid_token' }, { status: 401 })),
    })
    expect(expired.status).toBe(502)
    expect(await expired.json()).toEqual({ error: 'Hardcover API error', upstreamStatus: 401 })

    const graphqlError = await handleReadingRequest(request(), {
      token: 'abc', userId: '42', fetchImpl: vi.fn(async () => Response.json({ errors: [{ message: 'field not found' }] })),
    })
    expect(graphqlError.status).toBe(502)
    for (const response of [unset, expired, graphqlError]) {
      expect(response.headers.get('Netlify-CDN-Cache-Control')).toContain('max-age=300')
    }
  })

  it('maps a timeout to 504 and rejects anything but GET', async () => {
    const timeout = vi.fn(async () => { throw new DOMException('timed out', 'TimeoutError') })
    expect((await handleReadingRequest(request(), { token: 'abc', userId: '42', fetchImpl: timeout })).status).toBe(504)
    expect((await handleReadingRequest(request('POST'), { token: 'abc', userId: '42' })).status).toBe(405)
  })
})

describe('resolveReading', () => {
  it('matches a shelf book by title, ignoring the subtitle, and uses the shelf’s names', () => {
    const read = resolveReading(toReading(row))
    expect(read.id).toBe('ddia')
    expect(read.title).toBe(BOOKS.find((book) => book.id === 'ddia').title)
    expect(read.progress).toBe(42)
  })

  it('keeps a book that isn’t on the shelf, with its Hardcover link', () => {
    const read = resolveReading({ title: 'Project Hail Mary', by: 'Andy Weir', url: 'https://hardcover.app/books/project-hail-mary', progress: 10 })
    expect(read).toEqual({ id: null, title: 'Project Hail Mary', by: 'Andy Weir', progress: 10, url: 'https://hardcover.app/books/project-hail-mary' })
    expect(resolveReading(null)).toBeNull()
  })
})

describe('useCurrentRead', () => {
  function Probe() {
    const read = useCurrentRead()
    return <p>{read ? `${read.title} · ${read.id ?? 'off shelf'} · ${read.progress}` : 'nothing'}</p>
  }

  afterEach(() => resetCurrentRead())

  it('starts from status.json and switches to Hardcover’s answer, then caches it', async () => {
    const fetchMock = vi.fn(async () => Response.json({ reading: { title: 'Project Hail Mary', by: 'Andy Weir', url: null, progress: 10 } }))
    vi.stubGlobal('fetch', fetchMock)
    render(<Probe />)
    expect(screen.getByText(`${CURRENT_READ.title} · ${CURRENT_READ.id} · ${CURRENT_READ.progress}`)).toBeInTheDocument()
    expect(await screen.findByText('Project Hail Mary · off shelf · 10')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/reading', expect.anything())
    expect(JSON.parse(localStorage.getItem('reading_v1')).reading.title).toBe('Project Hail Mary')
  })

  it('reads a fresh cache without a request', async () => {
    localStorage.setItem('reading_v1', JSON.stringify({ savedAt: Date.now(), reading: null }))
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await act(async () => { render(<Probe />) })
    expect(screen.getByText('nothing')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('keeps status.json when the function fails or answers something else', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ players: {} })))
    await act(async () => { render(<Probe />) })
    expect(screen.getByText(`${CURRENT_READ.title} · ${CURRENT_READ.id} · ${CURRENT_READ.progress}`)).toBeInTheDocument()
    expect(localStorage.getItem('reading_v1')).toBeNull()
  })
})

describe('Home’s reading corner', () => {
  afterEach(() => resetCurrentRead())

  it('links a shelf book to its card, and any other book to Hardcover in a new tab', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })))
    const { unmount } = render(<StatusCorner onNavigate={() => {}} animate={false} />)
    expect(screen.getByRole('link', { name: new RegExp(CURRENT_READ.title) })).toHaveAttribute('href', `/room#${CURRENT_READ.id}`)
    unmount()
    resetCurrentRead()

    const url = 'https://hardcover.app/books/project-hail-mary'
    vi.stubGlobal('fetch', vi.fn(async (input) => (
      input === '/api/reading'
        ? Response.json({ reading: { title: 'Project Hail Mary', by: 'Andy Weir', url, progress: 10 } })
        : new Response('', { status: 503 })
    )))
    render(<StatusCorner onNavigate={() => {}} animate={false} />)
    const link = await screen.findByRole('link', { name: /Project Hail Mary.*opens in a new tab/ })
    expect(link).toHaveAttribute('href', url)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveTextContent('Andy Weir')
  })
})
