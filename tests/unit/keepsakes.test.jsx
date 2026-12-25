import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Box3 } from 'three'
import InspectCard from '../../src/components/room/InspectCard'
import { createViewer } from '../../src/components/room/stages/viewer'
import { objectById } from '../../src/data/room'
import { minionDuo, plushies } from '../../src/studio/minions'

vi.mock('../../src/components/room/stages/viewer', () => ({ createViewer: vi.fn() }))

describe('plush keepsakes', () => {
  it.each([
    ['duo', minionDuo, 2],
    ['trio', plushies, 3],
  ])('centers the %s on the shelf and leaves space through a full turn', (_, build, count) => {
    const shelf = new Box3().setFromObject(build({ detail: 12 }))
    expect(shelf.min.x).toBeCloseTo(-shelf.max.x)
    const { children } = build({ turnable: true })
    expect(children).toHaveLength(count)
    for (let step = 0; step < 16; step++) {
      const bounds = children.map(toy => {
        toy.rotation.y = step * Math.PI / 8
        return new Box3().setFromObject(toy, true)
      })
      for (let i = 1; i < count; i++) {
        expect(bounds[i].min.x - bounds[i - 1].max.x).toBeGreaterThan(.1)
      }
    }
  })

  it.each(['minion-duo', 'minions'])('shows the %s still without WebGL or unusable controls', id => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
    vi.stubGlobal('WebGL2RenderingContext', undefined)
    const object = objectById(id)
    render(<InspectCard object={object} />)
    const { label, thumbnail } = object.stage
    expect(screen.getByRole('img', { name: label })).toHaveAttribute('src', thumbnail)
    expect(readFileSync(resolve(import.meta.dirname, '../../public' + thumbnail)).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: 'Turn left' })).toBeNull()
  })

  it('opens the pair in its own pose and falls back to the pair on context loss', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
    vi.stubGlobal('WebGL2RenderingContext', class {})
    const dispose = vi.fn()
    createViewer.mockReturnValueOnce({ ready: Promise.resolve(), dispose })
    const object = objectById('minion-duo')
    render(<InspectCard object={object} />)
    await screen.findByRole('button', { name: 'Reset angle' })
    expect(createViewer).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({
      scene: 'minion-duo', pose: object.stage.pose,
    }))
    fireEvent(screen.getByRole('img'), new Event('webglcontextlost'))
    expect(dispose).toHaveBeenCalledOnce()
    expect(screen.getByRole('img')).toHaveAttribute('src', '/room/minion-duo.webp')
    expect(screen.queryByRole('button', { name: 'Turn right' })).toBeNull()
  })
})

describe('shelf photo galleries', () => {
  it.each(['cap', 'helmet'])('ships a self-contained 3D %s and a pose for every photo', id => {
    const { model, views } = objectById(id).stage
    // The shelf draws its own small copy; the card draws the full one.
    const [, meta] = [model.shelf, model.src].map(src => {
      const file = readFileSync(resolve(import.meta.dirname, '../../public' + src))
      expect(file.toString('ascii', 0, 4)).toBe('glTF')
      expect(file.readUInt32LE(4)).toBe(2)
      expect(file.readUInt32LE(8)).toBe(file.length)
      const parsed = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)))
      expect(parsed.meshes.length).toBeGreaterThan(0)
      expect([...parsed.buffers, ...(parsed.images ?? [])].every(asset => !asset.uri)).toBe(true)
      return parsed
    })
    if (id === 'helmet') {
      const stand = meta.nodes.find(node => node.name === 'Display_Stand')
      expect(stand.children.length).toBeGreaterThan(0)
    }
    if (id === 'cap') {
      const patch = meta.materials.find(material => material.name.includes('original embroidery'))
      const texture = meta.textures[patch.pbrMetallicRoughness.baseColorTexture.index]
      expect(meta.images[texture.source].bufferView).toBeDefined()
    }
    for (const { pose } of views) {
      expect(Number.isFinite(pose.yaw) && Number.isFinite(pose.pitch)).toBe(true)
    }
  })

  it('uses photos directly without WebGL', () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
    vi.stubGlobal('WebGL2RenderingContext', undefined)
    render(<InspectCard object={objectById('cap')} />)
    expect(screen.getByRole('group')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'View in 3D' })).toBeNull()
  })

  it('returns to photos automatically if the model fails to load', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
    vi.stubGlobal('WebGL2RenderingContext', class {})
    createViewer.mockImplementationOnce(() => ({ ready: Promise.reject(new Error('offline')), dispose() {} }))
    render(<InspectCard object={objectById('helmet')} />)
    expect(await screen.findByRole('group')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'View in 3D' })).toBeNull()
  })

  it.each(['cap', 'helmet'])('opens the %s in 3D and remembers the selected photo', async id => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
    vi.stubGlobal('WebGL2RenderingContext', class {})
    createViewer.mockReturnValue({ ready: Promise.resolve(), dispose() {} })
    const object = objectById(id)
    const { views, label } = object.stage
    render(<InspectCard object={object} />)
    const dialog = screen.getByRole('dialog', { name: object.title })
    await within(dialog).findByRole('button', { name: 'Reset angle' })
    expect(createViewer).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({
      src: object.stage.model.src, pose: views[0].pose,
    }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'View photos' }))
    const gallery = within(dialog).getByRole('group', { name: label })
    const button = name => within(gallery).getByRole('button', { name })
    const check = view => {
      expect(button(view.label)).toHaveAttribute('aria-current', 'true')
      expect(within(gallery).getByRole('img')).toHaveAttribute('alt', `${label}, ${view.label}`)
    }
    check(views[0])
    fireEvent.keyDown(within(dialog).getByRole('button', { name: 'Close' }), { key: 'ArrowLeft' })
    check(views.at(-1))
    fireEvent.click(button('Next view'))
    check(views[0])
    fireEvent.click(button('Previous view'))
    check(views.at(-1))
    for (const view of views) {
      fireEvent.click(button(view.label))
      check(view)
    }
    fireEvent.click(within(dialog).getByRole('button', { name: 'View in 3D' }))
    expect(within(dialog).queryByRole('group', { name: label })).toBeNull()
    await within(dialog).findByRole('button', { name: 'Reset angle' })
    expect(createViewer).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ pose: views.at(-1).pose }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'View photos' }))
    expect(within(dialog).getByRole('img')).toHaveAttribute('alt', `${label}, ${views.at(-1).label}`)
  })
})
