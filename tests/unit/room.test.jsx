import { StrictMode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToString } from 'react-dom/server'
import RoomPage from '../../src/pages/RoomPage'
import { OBJECTS, SECRETS, WALLS, objectById } from '../../src/data/room'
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

  it('renders on the server with one h1', () => {
    const html = renderToString(<RoomPage onNavigate={() => {}} />)
    expect(html.match(/<h1/g)).toHaveLength(1)
    expect(html).toContain('The desk')
  })

  it('shows a wall’s objects and switches walls from the drawing', async () => {
    const user = userEvent.setup()
    renderRoom()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('button', { name: /The PC/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'TV and consoles' }))
    expect(screen.getByRole('heading', { level: 2, name: 'TV and consoles' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Wii U/ })).toBeInTheDocument()
  })

  it('lists every object in the index', async () => {
    const user = userEvent.setup()
    renderRoom()
    await user.click(screen.getByRole('button', { name: 'Index' }))
    for (const object of OBJECTS) {
      expect(screen.getAllByRole('button', { name: new RegExp(object.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).length).toBeGreaterThan(0)
    }
  })

  it('opens a card with the line, and opening a console finds a secret', async () => {
    const user = userEvent.setup()
    renderRoom()
    await user.click(screen.getByRole('button', { name: 'TV and consoles' }))
    await user.click(screen.getByRole('button', { name: /DS$/ }))
    const card = screen.getByRole('heading', { level: 2, name: 'DS' }).closest('dialog')
    expect(within(card).getByText(/Pokémon Diamond/, { selector: 'blockquote' })).toBeInTheDocument()
    expect(within(card).getByText(/CC BY 4.0/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Secrets 1\/6/ })).toBeInTheDocument()
    await user.click(within(card).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('heading', { level: 2, name: 'DS' })).toBeNull()
  })

  it('finds the trilogy secret after all three films, and the cheat code', async () => {
    const user = userEvent.setup()
    renderRoom()
    await user.click(screen.getByRole('button', { name: 'The shelf' }))
    for (const name of ['Batman Begins', 'The Dark Knight', 'The Dark Knight Rises']) {
      await user.click(screen.getByRole('button', { name: new RegExp(`${name}$`) }))
      const card = screen.getByRole('heading', { level: 2, name }).closest('dialog')
      await user.click(within(card).getByRole('button', { name: 'Close' }))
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

  it('replays the tour from Index', async () => {
    localStorage.setItem('room_tour_v1', 'done')
    const user = userEvent.setup()
    renderRoom()
    await user.click(screen.getByRole('button', { name: 'Index' }))
    await user.click(screen.getByRole('button', { name: /Show me around/ }))
    expect(await screen.findByText('This is my room')).toBeInTheDocument()
  })

  it('finds the extra-life secret after three taps on the Galaxy 2 cover', async () => {
    const user = userEvent.setup()
    renderRoom()
    await user.click(screen.getByRole('button', { name: 'The shelf' }))
    await user.click(screen.getByRole('button', { name: /Super Mario Galaxy 2/ }))
    const cover = screen.getByRole('button', { name: /cover\. Tap it/ })
    for (let i = 0; i < 3; i += 1) await user.click(cover)
    expect(screen.getByRole('button', { name: /Secrets 1\/6/ })).toBeInTheDocument()
  })

  it('opens a game’s own card from a console card', async () => {
    const user = userEvent.setup()
    renderRoom()
    await user.click(screen.getByRole('button', { name: 'TV and consoles' }))
    await user.click(screen.getByRole('button', { name: /Wii U$/ }))
    const card = screen.getByRole('heading', { level: 2, name: 'Wii U' }).closest('dialog')
    await user.click(within(card).getByRole('button', { name: /Splatoon/ }))
    const game = screen.getByRole('heading', { level: 2, name: 'Splatoon' }).closest('dialog')
    expect(within(game).getByText('Wii U')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Wii U' })).toBeNull()
  })

  it('shows recently played Steam games on the TV, each with a card', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      if (String(url).includes('endpoint=recent')) {
        return Response.json({ response: { games: [{ appid: 1245620, name: 'ELDEN RING', playtime_2weeks: 300, playtime_forever: 9000 }] }, _metadata: { timestamp: Date.now() } })
      }
      return Response.json({ response: { players: [{}] }, _metadata: { timestamp: Date.now() } })
    }))
    const user = userEvent.setup()
    renderRoom()
    await user.click(screen.getByRole('button', { name: 'TV and consoles' }))
    await user.click(await screen.findByRole('button', { name: /ELDEN RING/ }))
    const card = screen.getByRole('heading', { level: 2, name: 'ELDEN RING' }).closest('dialog')
    expect(within(card).getByText('5h')).toBeInTheDocument()
    // A game card isn't a console: no console secret for it.
    expect(screen.getByRole('button', { name: /Secrets 0\/6/ })).toBeInTheDocument()
    expect(within(card).getByText('150h')).toBeInTheDocument()
  })
})
