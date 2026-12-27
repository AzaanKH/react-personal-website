import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { StudioContext } from '../../src/studio/context'
import LookMenu from '../../src/studio/LookMenu'
import { LOOKS, readLook, readSeason, saveLook, SEASONS } from '../../src/studio/looks'
import { shaders } from '../../src/studio/lookShaders'
import { sets, TREE } from '../../src/studio/lookSets'

function Menu({ look = 'clay', ...props }) {
  const [style, setStyle] = useState({ look, moving: true })
  return (
    <StudioContext value={{ ...style, setLook: change => setStyle({ ...style, ...change }) }}>
      <LookMenu {...props} />
      <p>{style.look} {style.moving ? 'moving' : 'still'}</p>
      <button type="button">Outside</button>
    </StudioContext>
  )
}

describe('the room’s looks', () => {
  it('starts from clay, then from the last choice', () => {
    expect(readLook()).toEqual({ look: 'clay', moving: true, sky: undefined })
    saveLook({ look: 'pixel', moving: false })
    expect(readLook()).toEqual({ look: 'pixel', moving: false, sky: undefined })
  })

  it('lets the URL override the look and the sky, and ignores names it doesn’t know', () => {
    saveLook({ look: 'pixel', moving: true })
    window.history.replaceState(null, '', '/?look=anime&sky=snow')
    expect(readLook()).toMatchObject({ look: 'anime', sky: 'snow' })
    window.history.replaceState(null, '', '/?look=manga&sky=frogs')
    expect(readLook()).toMatchObject({ look: 'pixel', sky: undefined })
    localStorage.setItem('room_look_v1', '{oops')
    expect(readLook().look).toBe('clay')
  })

  it('doesn’t save a look that only came from the URL', () => {
    saveLook({ look: 'anime' })
    window.history.replaceState(null, '', '/?look=pixel')
    saveLook({ moving: false })
    window.history.replaceState(null, '', '/')
    expect(readLook()).toMatchObject({ look: 'anime', moving: false })
  })

  it('has a tree for every season, bare in winter, and lets the URL choose the season', () => {
    expect(Object.keys(TREE).sort()).toEqual([...SEASONS].sort())
    expect(TREE.winter).toMatchObject({ leaves: [], falls: 0 })
    expect(readSeason()).toBe('auto')
    window.history.replaceState(null, '', '/?season=fall')
    expect(readSeason()).toBe('fall')
  })

  it('has a shader and a set for every look but clay', () => {
    expect(Object.keys(sets)).toEqual(Object.keys(shaders))
    expect(['clay', ...Object.keys(shaders)]).toEqual(LOOKS.map(({ id }) => id))
  })

  it('switches from the Style button, which closes with Escape or a press outside', async () => {
    render(<Menu />)
    const button = screen.getByRole('button', { name: 'Style: Clay' })
    await userEvent.click(button)
    expect(screen.getByRole('radio', { name: 'Clay' })).toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: 'Pixel' }))
    expect(screen.getByText('pixel moving')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('radio')).toBeNull()
    expect(button).toHaveFocus()
    await userEvent.click(button)
    await userEvent.click(screen.getByRole('button', { name: 'Outside' }))
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('shines once, after the room’s swing, and never once a style is chosen', async () => {
    // A fresh copy: it remembers for the whole page load.
    vi.resetModules()
    const { default: Fresh } = await import('../../src/studio/LookMenu')
    const { StudioContext: Context } = await import('../../src/studio/context')
    const menu = (props) => <Context value={{ look: 'clay', setLook() {} }}><Fresh {...props} /></Context>
    const button = () => screen.getByRole('button', { name: 'Style: Clay' })

    saveLook({ look: 'clay' })
    const chosen = render(menu())
    expect(button()).not.toHaveAttribute('data-shine')
    chosen.unmount()
    localStorage.clear()

    const first = render(menu({ waiting: true }))
    expect(button()).not.toHaveAttribute('data-shine')
    first.rerender(menu())
    expect(button()).toHaveAttribute('data-shine')
    await userEvent.click(button())
    expect(button()).not.toHaveAttribute('data-shine')
    first.unmount()
    render(menu())
    expect(button()).not.toHaveAttribute('data-shine')
  })

  it('offers to stop only the looks that move', async () => {
    render(<Menu look="anime" />)
    await userEvent.click(screen.getByRole('button', { name: 'Style: Anime' }))
    await userEvent.click(screen.getByRole('switch', { name: 'Moving scenery' }))
    expect(screen.getByText('anime still')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Storybook' }))
    expect(screen.queryByRole('switch')).toBeNull()
  })

  it('keeps the switch on the visitor’s choice where the machine paused the scenery, and says why', async () => {
    render(<Menu look="anime" paused />)
    await userEvent.click(screen.getByRole('button', { name: 'Style: Anime' }))
    const moving = screen.getByRole('switch', { name: 'Moving scenery' })
    expect(moving).toBeChecked()
    expect(moving).toHaveAccessibleDescription('Paused: too slow on this device')
    await userEvent.click(moving)
    expect(screen.getByText('anime still')).toBeInTheDocument()
    expect(moving).not.toBeChecked()
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })
})
