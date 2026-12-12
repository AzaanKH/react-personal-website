import { computeAccessibleName } from 'dom-accessibility-api'
import { StrictMode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToString } from 'react-dom/server'
import RoomPage from '../../src/pages/RoomPage'
import { BOOKS, CURRENT_READ, OBJECTS, SECRETS, WALLS, gameObject, mediaObject, objectById, withCurrentRead } from '../../src/data/room'
import status from '../../src/data/status.json'
import modelCredits from '../../src/data/modelCredits.json'
import interests from '../../src/data/interests.json'
import { findSecret, resetRoomSecrets } from '../../src/lib/roomSecrets'
import { readdirSync } from 'node:fs'
import path from 'node:path'

const PUBLIC = path.resolve(import.meta.dirname, '../../public')

function stubNetwork() {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
}

const renderRoom = () => render(<RoomPage onNavigate={vi.fn()} />)

describe('room data', () => {
  it('puts every object on a real wall, with a line and a stage', () => {
    const walls = new Set(WALLS.map((wall) => wall.id))
    const ids = new Set()
    for (const object of OBJECTS) {
      expect(walls.has(object.wall), object.id).toBe(true)
      // Books and some shelf posters are waiting on Azaan's own line.
      if (object.line != null) expect(object.line.length, object.id).toBeGreaterThan(10)
      else expect(object.book || object.stage.type === 'poster', object.id).toBe(true)
      expect(object.stage?.type, object.id).toBeTruthy()
      expect(ids.has(object.id), `duplicate ${object.id}`).toBe(false)
      ids.add(object.id)
    }
  })

  it('ships every model it uses, each with a credit', () => {
    const models = new Set(readdirSync(path.join(PUBLIC, 'room/models')))
    for (const object of OBJECTS.filter((item) => item.stage.type === 'model')) {
      expect(models.has(object.stage.file), object.stage.file).toBe(true)
      expect(modelCredits.find((credit) => credit.file === object.stage.file), object.stage.file).toBeTruthy()
    }
    for (const credit of modelCredits) {
      expect(credit.license).toBe('CC BY 4.0')
      expect(credit.author && credit.source && credit.changes).toBeTruthy()
    }
  })

  it('ships every photo view in both formats and sizes', () => {
    for (const id of ['helmet', 'cap']) {
      for (const view of objectById(id).stage.views) {
        const files = new Set(readdirSync(path.join(PUBLIC, path.dirname(view.base))))
        for (const suffix of ['-640.avif', '-640.webp', '-1080.avif', '-1080.webp']) {
          expect(files.has(`${path.basename(view.base)}${suffix}`), view.base + suffix).toBe(true)
        }
      }
    }
  })

  it('ships every window photo size', () => {
    const files = new Set(readdirSync(path.join(PUBLIC, 'room')))
    for (const id of ['skyline', 'holiday', 'closeup']) {
      for (const w of [800, 1200, 1800, 2400]) {
        for (const ext of ['avif', 'webp']) expect(files.has(`kerry-park-${id}-${w}.${ext}`), `${id}-${w}.${ext}`).toBe(true)
      }
      expect(files.has(`kerry-park-${id}-1200.jpg`)).toBe(true)
    }
  })

  it('ships every book cover, and gives every shelf poster real art', () => {
    const covers = new Set(readdirSync(path.join(PUBLIC, 'room/books')))
    const books = OBJECTS.filter((object) => object.book)
    expect(books.map((book) => book.title)).toEqual(expect.arrayContaining(['Designing Data-Intensive Applications', 'The Kubernetes Book', 'Coding Interview Patterns']))
    for (const book of books) expect(covers.has(path.basename(book.stage.src)), book.stage.src).toBe(true)
    for (const id of ['batman-begins', 'dark-knight', 'dark-knight-rises', 'smg2', 'p5r', 'bg3', 'elden-ring', 'tft']) {
      expect(objectById(id)?.stage, id).toMatchObject({ type: 'poster', src: expect.stringMatching(/^https:/) })
    }
  })

  it('keeps every spine label short enough to stand in one or two columns', () => {
    // The Inside shelf draws each book as a spine with its label set vertically; past about
    // 30 characters it wraps into three cramped columns (try ?data=worst in dev).
    for (const book of BOOKS) expect(book.spine.label.length, book.spine.label).toBeLessThanOrEqual(30)
  })

  it('gives every shelf object with a source a poster on the page', () => {
    const keys = new Set([
      ...['movies', 'shows', 'anime'].flatMap((list) => interests[list].map((entry) => `${list}:tmdb:${entry.tmdbId}`)),
      ...interests.games.map((game) => (game.appid ? `games:steam:${game.appid}` : `games:igdb:${game.igdbId}`)),
    ])
    for (const object of OBJECTS.filter((item) => item.source)) expect(keys.has(object.source), object.id).toBe(true)
  })

  it('opens the shelf’s own card for a poster that is also on the shelf', () => {
    const darkKnight = interests.movies.find((entry) => entry.title === 'The Dark Knight')
    const card = mediaObject('movies', darkKnight)
    expect(card).toMatchObject({ id: 'dark-knight', trilogy: true, line: objectById('dark-knight').line })
    expect(card.href.url).toBe(`https://www.themoviedb.org/movie/${darkKnight.tmdbId}`)

    const galaxy = interests.games.find((game) => game.title === 'Super Mario Galaxy 2')
    expect(gameObject(galaxy)).toMatchObject({ id: 'smg2', oneUp: true })
  })

  it('builds a card for any other entry, with its rating and review', () => {
    const show = { ...interests.shows[0], rating: 4.5, review: 'Watched it twice.' }
    const card = mediaObject('shows', show)
    expect(card).toMatchObject({ id: `shows-${show.tmdbId}`, title: show.title, kicker: 'Show', line: 'Watched it twice.' })
    expect(card.facts).toContainEqual({ k: 'My rating', v: '4.5 / 5' })
    expect(card.href.url).toBe(`https://www.themoviedb.org/tv/${show.tmdbId}`)
  })

  it('merges Steam’s hours into a shelf game’s card', () => {
    const card = gameObject({ title: 'ELDEN RING', appid: 1245620, platform: 'steam', minutes2w: 300, minutesTotal: 9000 })
    expect(card.id).toBe('elden-ring')
    expect(card.facts).toEqual(expect.arrayContaining([{ k: 'Last two weeks', v: '5h' }, { k: 'All time', v: '150h' }]))
    expect(card.href).toEqual({ url: 'https://store.steampowered.com/app/1245620', label: 'Steam store' })
  })

  it('names a book on the shelf as the current read, and shows its progress on that card only', () => {
    expect(CURRENT_READ?.id, 'status.json reading.book must be an id in BOOKS').toBe(status.reading.book)
    const book = withCurrentRead(objectById(CURRENT_READ.id), CURRENT_READ)
    expect(book.kicker).toBe('Currently reading')
    expect(book.facts).toContainEqual({ k: 'Progress', v: `${status.reading.progress}% through` })
    for (const other of OBJECTS.filter((object) => object.book && object.id !== CURRENT_READ.id)) {
      const card = withCurrentRead(other, CURRENT_READ)
      expect(card.kicker, other.id).toBe('Bookshelf')
      expect(card.facts.some(({ k }) => k === 'Progress'), other.id).toBe(false)
    }
    expect(withCurrentRead(objectById('helmet'), { ...CURRENT_READ, id: 'helmet' })).toBe(objectById('helmet'))
  })

  it('has six secrets', () => {
    expect(SECRETS).toHaveLength(6)
  })

  it('lists the PS4 games', () => {
    const titles = interests.games.filter((game) => game.platform === 'ps4').map((game) => game.title)
    expect(titles).toHaveLength(9)
    expect(titles).toEqual(expect.arrayContaining(['Batman: Arkham Knight', 'The Witcher 3: Wild Hunt', 'Grand Theft Auto V']))
  })

  it('lists Mario Kart 8 and Splatoon on the Wii U', () => {
    const titles = interests.games.filter((game) => game.platform === 'wiiu').map((game) => game.title)
    expect(titles).toEqual(expect.arrayContaining(['Mario Kart 8', 'Splatoon', 'Xenoblade Chronicles X']))
  })
})

describe('room page', () => {
  beforeEach(() => {
    stubNetwork()
    resetRoomSecrets()
  })

  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const card = (name) => screen.getByRole('heading', { level: 2, name }).closest('dialog')
  const closeCard = (name) => userEvent.setup().click(within(card(name)).getByRole('button', { name: 'Close' }))

  it('renders on the server with one h1 and every wall', () => {
    const html = renderToString(<RoomPage onNavigate={() => {}} />)
    expect(html.match(/<h1/g)).toHaveLength(1)
    for (const wall of WALLS) expect(html).toContain(`id="${wall.id}"`)
    // The interests it absorbed are still there to crawl.
    expect(html).toContain('id="gaming"')
    expect(html).toContain('id="movies"')
  })

  it('has a section per wall, and a map that links to each', () => {
    renderRoom()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    const map = screen.getByRole('navigation', { name: 'Walls' })
    for (const wall of WALLS) {
      expect(within(map).getByRole('link', { name: new RegExp(escape(wall.title)) })).toHaveAttribute('href', `#${wall.id}`)
      expect(document.getElementById(wall.id)).toContainElement(screen.getByRole('heading', { level: 2, name: `${wall.heading[0]} ${wall.heading[1]}` }))
    }
    // Football and gaming are on the TV wall; movies, shows, and anime are on the shelf.
    expect(document.getElementById('screen')).toContainElement(document.getElementById('football'))
    expect(document.getElementById('screen')).toContainElement(document.getElementById('gaming'))
    expect(document.getElementById('shelf')).toContainElement(document.getElementById('movies'))
  })

  it('scrolls to a wall from the map without changing the URL', async () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    const user = userEvent.setup()
    renderRoom()
    await user.click(within(screen.getByRole('navigation', { name: 'Walls' })).getByRole('link', { name: /The desk/ }))
    expect(scrollIntoView).toHaveBeenCalled()
    expect(scrollIntoView.mock.contexts).toContain(document.getElementById('desk'))
    expect(window.location.hash).toBe('')
    delete Element.prototype.scrollIntoView
  })

  it('does not pull a visitor back to the landing section after they pick a wall', () => {
    vi.useFakeTimers()
    stubNetwork()
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    window.history.replaceState(null, '', '/room#movies')
    renderRoom()
    expect(scrollIntoView.mock.contexts).toContain(document.getElementById('movies'))
    // A bare click, as a screen reader sends it: no pointer or key events first.
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Walls' })).getByRole('link', { name: /The desk/ }))
    scrollIntoView.mockClear()
    act(() => vi.advanceTimersByTime(1500))
    expect(scrollIntoView.mock.contexts).not.toContain(document.getElementById('movies'))
    delete Element.prototype.scrollIntoView
    vi.useRealTimers()
  })

  it('can open every object in the room from the page', () => {
    // Objects with a source are posters on a shelf, under that entry's own title.
    const titles = new Map([
      ...['movies', 'shows', 'anime'].flatMap((list) => interests[list].map((entry) => [`${list}:tmdb:${entry.tmdbId}`, entry.title])),
      ...interests.games.map((game) => [game.appid ? `games:steam:${game.appid}` : `games:igdb:${game.igdbId}`, game.title]),
    ])
    renderRoom()
    // Compute accessible names once for the whole room, including project links.
    const controls = [...screen.getAllByRole('button'), ...screen.getAllByRole('link')]
    const names = controls.map(element => computeAccessibleName(element))
    for (const object of OBJECTS) {
      const title = titles.get(object.source) ?? object.title
      expect(names.some(name => name.endsWith(title)), object.id).toBe(true)
    }
  })

  it('opens a card with the line, and opening a console finds a secret', async () => {
    const user = userEvent.setup()
    renderRoom()
    await user.click(screen.getByRole('button', { name: /DS$/ }))
    expect(within(card('DS')).getByText(/Pokémon Diamond/, { selector: 'blockquote' })).toBeInTheDocument()
    expect(within(card('DS')).getByText(/CC BY 4.0/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Secrets 1\/6/ })).toBeInTheDocument()
    await closeCard('DS')
    expect(screen.queryByRole('heading', { level: 2, name: 'DS' })).toBeNull()
  })

  it('opens a card from a poster, and leaves a modifier click to the link', async () => {
    const user = userEvent.setup()
    renderRoom()
    const entry = interests.anime[0]
    const poster = screen.getByRole('link', { name: entry.title })
    expect(poster).toHaveAttribute('href', `https://www.themoviedb.org/tv/${entry.tmdbId}`)

    // jsdom can't open a tab; the card just mustn't open.
    poster.addEventListener('click', (event) => event.preventDefault(), { once: true })
    fireEvent.click(poster, { ctrlKey: true })
    expect(screen.queryByRole('heading', { level: 2, name: entry.title })).toBeNull()

    await user.click(poster)
    expect(within(card(entry.title)).getByRole('link', { name: /View on TMDB/ })).toHaveAttribute('href', `https://www.themoviedb.org/tv/${entry.tmdbId}`)
  })

  it('finds the trilogy secret after all three films on the movie shelf, and the cheat code', async () => {
    const user = userEvent.setup()
    renderRoom()
    for (const name of ['Batman Begins', 'The Dark Knight', 'The Dark Knight Rises']) {
      await user.click(screen.getByRole('link', { name }))
      await user.click(within(card(name)).getByRole('button', { name: 'Close' }))
    }
    expect(screen.getByRole('button', { name: /Secrets 1\/6/ })).toBeInTheDocument()

    for (const key of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) {
      fireEvent.keyDown(window, { key })
    }
    expect(screen.getByRole('button', { name: /Secrets 2\/6/ })).toBeInTheDocument()
  })

  it('reports a finish once, when all six are found', async () => {
    const fetchMock = vi.fn(async () => Response.json({ count: 3 }))
    vi.stubGlobal('fetch', fetchMock)
    renderRoom()
    await act(async () => {
      for (const secret of SECRETS) findSecret(secret.id)
    })
    const posts = fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')
    expect(posts).toHaveLength(1)
    expect(JSON.parse(posts[0][1].body)).toEqual({ finished: true })
    expect(screen.getByRole('button', { name: /Secrets 6\/6/ })).toBeInTheDocument()
  })

  it('shows a returning finisher today’s count, not the one saved when they finished', async () => {
    localStorage.setItem('room_finished_v1', JSON.stringify({ count: 3 }))
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ count: 10 })))
    const user = userEvent.setup()
    renderRoom()
    await act(async () => {
      for (const secret of SECRETS) findSecret(secret.id)
    })
    await user.click(screen.getByRole('button', { name: /Secrets 6\/6/ }))
    expect(await screen.findByText(/10 people have, you included/)).toBeInTheDocument()
  })

  it('keeps the visitor’s own finish when an earlier count arrives late', async () => {
    let releaseGet
    vi.stubGlobal('fetch', vi.fn((url, init) => {
      if (init?.method === 'POST') return Promise.resolve(Response.json({ count: 3, counted: true }))
      return new Promise((resolve) => { releaseGet = () => resolve(Response.json({ count: 2 })) })
    }))
    const user = userEvent.setup()
    renderRoom()
    await user.click(screen.getByRole('button', { name: /Secrets 0\/6/ }))
    await act(async () => {
      for (const secret of SECRETS) findSecret(secret.id)
    })
    await act(async () => releaseGet())
    expect(await screen.findByText(/3 people have, you included/)).toBeInTheDocument()
  })

  it('never shows fewer finishers than when this visitor finished', async () => {
    localStorage.setItem('room_finished_v1', JSON.stringify({ count: 3 }))
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ count: 2 })))
    const user = userEvent.setup()
    renderRoom()
    await act(async () => {
      for (const secret of SECRETS) findSecret(secret.id)
    })
    await user.click(screen.getByRole('button', { name: /Secrets 6\/6/ }))
    await act(async () => {})
    expect(screen.getByText(/3 people have, you included/)).toBeInTheDocument()
  })

  it('finds the cheat code from swipes on a touch screen', () => {
    renderRoom()
    const swipe = (dx, dy) => {
      fireEvent.touchStart(window, { touches: [{ clientX: 200, clientY: 300 }] })
      fireEvent.touchEnd(window, { changedTouches: [{ clientX: 200 + dx, clientY: 300 + dy }] })
    }
    for (const [dx, dy] of [[0, -80], [0, -80], [0, 80], [0, 80], [-80, 0], [80, 0], [-80, 0], [80, 0]]) swipe(dx, dy)
    expect(screen.getByRole('button', { name: /Secrets 1\/6/ })).toBeInTheDocument()
  })

  it('sends one finish under Strict Mode, so a duplicate can’t undo the credit', async () => {
    localStorage.setItem('room_secrets_v1', JSON.stringify(SECRETS.map((secret) => secret.id)))
    resetRoomSecrets()
    let posts = 0
    vi.stubGlobal('fetch', vi.fn(async (url, init) => {
      if (init?.method !== 'POST') return Response.json({ count: 4 })
      posts += 1
      return Response.json(posts === 1 ? { count: 4, counted: true } : { count: 4, counted: false })
    }))
    await act(async () => {
      render(<StrictMode><RoomPage onNavigate={vi.fn()} /></StrictMode>)
    })
    expect(posts).toBe(1)
    expect(JSON.parse(localStorage.getItem('room_finished_v1'))).toEqual({ count: 4, counted: true })
  })

  it('doesn’t claim a finish the server didn’t count', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url, init) => Response.json(init?.method === 'POST' ? { count: 1, counted: false } : { count: 1 })))
    const user = userEvent.setup()
    renderRoom()
    await act(async () => {
      for (const secret of SECRETS) findSecret(secret.id)
    })
    await user.click(screen.getByRole('button', { name: /Secrets 6\/6/ }))
    expect(await screen.findByText(/You found all six\. 1 person has been counted\./)).toBeInTheDocument()
    expect(screen.queryByText(/you were the first/)).toBeNull()
  })

  it('replays the tour', async () => {
    localStorage.setItem('room_tour_v1', 'done')
    const user = userEvent.setup()
    renderRoom()
    await user.click(screen.getByRole('button', { name: /Show me around/ }))
    expect(await screen.findByText('This is my room')).toBeInTheDocument()
  })

  it('gives no object an id that is also an id on the page, so /room#<id> is never ambiguous', () => {
    renderRoom()
    for (const object of OBJECTS) expect(document.getElementById(object.id), object.id).toBeNull()
  })

  it('opens an object’s card from a deep link, over its wall, and drops the hash on close', async () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    window.history.replaceState(null, '', '/room#ddia')
    renderRoom()
    const dialog = card('Designing Data-Intensive Applications')
    expect(within(dialog).getByText('Currently reading')).toBeInTheDocument()
    expect(within(dialog).getByText(`${status.reading.progress}% through`)).toBeInTheDocument()
    expect(scrollIntoView.mock.contexts).toContain(document.getElementById('shelf'))
    expect(screen.queryByText('This is my room')).toBeNull()
    await closeCard('Designing Data-Intensive Applications')
    expect(window.location.pathname).toBe('/room')
    expect(window.location.hash).toBe('')
    // No button opened it, so focus lands on the book on the shelf.
    expect(document.activeElement).toHaveAttribute('data-object', 'ddia')
    delete Element.prototype.scrollIntoView
  })

  it('keeps the query string when it drops a card’s hash', async () => {
    window.history.replaceState(null, '', '/room?ref=home#ddia')
    renderRoom()
    await closeCard('Designing Data-Intensive Applications')
    expect(window.location.pathname + window.location.search + window.location.hash).toBe('/room?ref=home')
  })

  it('opens a card when the hash changes on an open page, and Back closes it', () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    const changeHash = (url) => act(() => {
      window.history.replaceState(null, '', url)
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    renderRoom()
    expect(document.querySelector('dialog')).toBeNull()
    changeHash('/room#ddia')
    expect(card('Designing Data-Intensive Applications')).toBeInTheDocument()
    expect(scrollIntoView.mock.contexts).toContain(document.getElementById('shelf'))
    changeHash('/room')
    expect(document.querySelector('dialog')).toBeNull()
    expect(document.activeElement).toHaveAttribute('data-object', 'ddia')
    delete Element.prototype.scrollIntoView
  })

  it('drops the hash when a URL-opened card hands off to another, so Back leaves the new one', async () => {
    window.history.replaceState(null, '', '/room#switch')
    const user = userEvent.setup()
    renderRoom()
    const consoleCard = card('Switch')
    const game = within(consoleCard).getAllByRole('button').find((button) => button.closest('.room-card-games'))
    await user.click(game)
    expect(window.location.hash).toBe('')
    const gameTitle = document.getElementById('room-card-title').textContent
    expect(gameTitle).not.toBe('Switch')
    act(() => window.dispatchEvent(new HashChangeEvent('hashchange')))
    expect(card(gameTitle)).toBeInTheDocument()
    await closeCard(gameTitle)
    // Neither card had a trigger on the page: focus goes back to the console.
    expect(document.activeElement).toHaveAttribute('data-object', 'switch')
  })

  it('leaves a card the visitor opened when the hash changes', async () => {
    renderRoom()
    await userEvent.setup().click(screen.getByRole('button', { name: /DS$/ }))
    act(() => {
      window.history.replaceState(null, '', '/room#gaming')
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(card('DS')).toBeInTheDocument()
  })

  it('gives every object of its own a button to return focus to, on the page and Inside', async () => {
    window.matchMedia = vi.fn((query) => ({ matches: true, media: query, addEventListener() {}, removeEventListener() {} }))
    const ids = () => new Set([...document.querySelectorAll('[data-object]')].map((element) => element.dataset.object))
    const own = OBJECTS.filter((object) => !object.source).map((object) => object.id)
    renderRoom()
    expect([...ids()].sort()).toEqual(expect.arrayContaining(own.sort()))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Classic walkthrough' }))
    const inside = ids()
    expect(own.filter((id) => !inside.has(id))).toEqual([])
  })

  it('hands focus to the book Inside when a deep-linked card closes there', async () => {
    window.matchMedia = vi.fn((query) => ({ matches: true, media: query, addEventListener() {}, removeEventListener() {} }))
    const user = userEvent.setup()
    renderRoom()
    await user.click(screen.getByRole('button', { name: 'Classic walkthrough' }))
    act(() => {
      window.history.replaceState(null, '', '/room#ddia')
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    await closeCard('Designing Data-Intensive Applications')
    expect(document.activeElement).toHaveAttribute('data-object', 'ddia')
    expect(document.activeElement).toHaveClass('room-thing')
  })

  it('ignores a hash that names nothing, or is malformed', () => {
    for (const hash of ['#nope', '#%E0']) {
      window.history.replaceState(null, '', `/room${hash}`)
      const { unmount } = renderRoom()
      expect(document.querySelector('dialog')).toBeNull()
      unmount()
    }
  })

  it('waits on a deep link instead of starting the tour', () => {
    stubNetwork()
    window.history.replaceState(null, '', '/room#gaming')
    renderRoom()
    expect(screen.queryByText('This is my room')).toBeNull()
    expect(localStorage.getItem('room_tour_v1')).toBeNull()
  })

  it('finds the extra-life secret after three taps on the Galaxy 2 cover', async () => {
    const user = userEvent.setup()
    renderRoom()
    await user.click(screen.getByRole('link', { name: 'Super Mario Galaxy 2' }))
    const cover = screen.getByRole('button', { name: /cover\. Tap it/ })
    for (let i = 0; i < 3; i += 1) await user.click(cover)
    expect(screen.getByRole('button', { name: /Secrets 1\/6/ })).toBeInTheDocument()
  })

  it('lists the PC’s games on its card, without counting it as a console', async () => {
    const user = userEvent.setup()
    renderRoom()
    await user.click(screen.getByRole('button', { name: /The PC$/ }))
    const pcGames = interests.games.filter((game) => game.platform === 'steam' || game.platform === 'pc')
    expect(within(card('The PC')).getByText(`Favourites I play on it · ${pcGames.length}`)).toBeInTheDocument()
    await user.click(within(card('The PC')).getByRole('button', { name: /DOOM Eternal/ }))
    expect(card('DOOM Eternal')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Secrets 1\/6/ })).toBeNull()
  })

  it('opens a game’s own card from a console card', async () => {
    const user = userEvent.setup()
    renderRoom()
    await user.click(screen.getByRole('button', { name: /Wii U$/ }))
    await user.click(within(card('Wii U')).getByRole('button', { name: /Splatoon/ }))
    expect(within(card('Splatoon')).getByText('Wii U')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Wii U' })).toBeNull()
  })

  it('shows recently played Steam games, each opening its card', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      if (String(url).includes('endpoint=recent')) {
        return Response.json({ response: { games: [{ appid: 1245620, name: 'ELDEN RING', playtime_2weeks: 300, playtime_forever: 9000 }] }, _metadata: { timestamp: Date.now() } })
      }
      return Response.json({ response: { players: [{}] }, _metadata: { timestamp: Date.now() } })
    }))
    const user = userEvent.setup()
    renderRoom()
    const recent = (await screen.findByRole('heading', { level: 4, name: 'Recently played' })).parentElement.parentElement
    await user.click(within(recent).getByRole('link', { name: 'ELDEN RING' }))
    // It's on the shelf too, so it opens the shelf's card, with Steam's hours added.
    const game = card('Elden Ring')
    expect(within(game).getByText('5h')).toBeInTheDocument()
    expect(within(game).getByText('150h')).toBeInTheDocument()
    // A game card isn't a console: no console secret for it.
    expect(screen.getByRole('button', { name: /Secrets 0\/6/ })).toBeInTheDocument()
  })
})
