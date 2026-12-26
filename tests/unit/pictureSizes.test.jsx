import { afterEach, describe, expect, it, vi } from 'vitest'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { act, fireEvent, render } from '@testing-library/react'
import PosterCard from '../../src/components/interests/PosterCard'
import { GameShelf } from '../../src/components/room/LiveBits'
import { PosterStage } from '../../src/components/room/stages/MediaStages'
import { ProjectThumb } from '../../src/components/projects/ProjectVisual'
import { projects } from '../../src/data/projects'
import { gameObject } from '../../src/data/room'
import { steamArt } from '../../src/lib/posters'
import { loadPicture } from '../../src/studio/pictures'

const IGDB = 'https://images.igdb.com/igdb/image/upload'
const art = { capsule: 'https://cdn.test/capsule_2x.jpg', capsuleSmall: 'https://cdn.test/capsule.jpg', header: 'https://cdn.test/header.jpg' }
const image = (container) => container.querySelector('img')
const has = (img, name) => img.srcset.includes(name)

describe('a tile', () => {
  it('offers a hashed Steam capsule at tile size, then tries the full one, the header and the title', () => {
    const { container } = render(<ul><PosterCard title="Nioh 3" {...steamArt(3681010, art)} /></ul>)
    expect(has(image(container), `${art.capsuleSmall} 300w`)).toBe(true)
    fireEvent.error(image(container))
    expect(image(container)).toHaveAttribute('src', art.capsule)
    expect(image(container)).not.toHaveAttribute('srcset')
    fireEvent.error(image(container))
    expect(image(container)).toHaveAttribute('src', art.header)
    expect(image(container)).toHaveClass('object-contain')
    fireEvent.error(image(container))
    expect(image(container)).toBeNull()
    expect(container).toHaveTextContent('Nioh 3')
  })

  it("offers a console game's cover at tile size, then tries the full one", () => {
    const game = gameObject({ title: 'Persona 4 Golden', platform: 'ps4', cover: 'co1n1x' })
    const { container } = render(<GameShelf games={[game]} onOpen={() => {}} label="Games" />)
    expect(has(image(container), `${IGDB}/t_cover_big/co1n1x.jpg 264w`)).toBe(true)
    fireEvent.error(image(container))
    expect(image(container)).toHaveAttribute('src', `${IGDB}/t_cover_big_2x/co1n1x.jpg`)
    expect(image(container)).not.toHaveAttribute('srcset')
  })
})

describe("a game's card", () => {
  const { stage } = gameObject({ title: 'Persona 4 Golden', platform: 'ps4', cover: 'co1n1x' })
  let settle
  // jsdom loads no pictures: the tile's is marked as loaded, and the large one's load is held.
  const openFromTile = (dpr) => {
    vi.stubGlobal('devicePixelRatio', dpr)
    vi.stubGlobal('Image', class { decode() { return new Promise((resolve, reject) => { settle = { resolve, reject } }) } })
    const tile = document.createElement('img')
    Object.defineProperties(tile, { currentSrc: { value: stage.small?.src }, naturalWidth: { value: 264 } })
    document.body.append(tile)
    return image(render(<PosterStage stage={stage} title="Persona 4 Golden" />).container)
  }
  afterEach(() => {
    settle = undefined
    document.body.replaceChildren()
  })

  it("shows the tile's picture at the full size until the large one has loaded", async () => {
    const img = openFromTile(2)
    expect(img.srcset).toBe(`${stage.small.src} 264w`)
    expect(img.sizes).toBe('528px')
    await act(async () => settle.resolve())
    expect(img).not.toHaveAttribute('srcset')
    expect(img).toHaveAttribute('src', stage.src)
  })

  it("keeps the tile's picture when the large one fails", async () => {
    const img = openFromTile(3)
    await act(async () => settle.reject(new Error('404')))
    expect(has(img, stage.small.src)).toBe(true)
  })

  it("asks for nothing more on a 1x screen", () => {
    expect(has(openFromTile(1), stage.small.src)).toBe(true)
    expect(settle).toBeUndefined()
  })
})

describe("a project's still", () => {
  const shots = projects.filter((project) => project.screenshot.type === 'image')

  it('has a small file on disk', () => {
    for (const { screenshot } of shots) {
      expect(existsSync(path.resolve(import.meta.dirname, `../../public${screenshot.small?.src}`))).toBe(true)
    }
  })

  it("is the small file, unless the room's monitor already loaded the full one", () => {
    const [project] = shots
    const thumb = () => image(render(<ProjectThumb project={project} />).container)
    expect(has(thumb(), `${project.screenshot.small?.src} 640w`)).toBe(true)
    loadPicture(project.screenshot.src)
    expect(thumb()).not.toHaveAttribute('srcset')
  })
})
