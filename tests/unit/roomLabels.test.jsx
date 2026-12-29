import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const engine = vi.hoisted(() => ({
  light() {}, focus() {}, turn() {}, dispose() {}, project() {}, start: vi.fn(), drag: vi.fn(), end: vi.fn(), peek: vi.fn(), stir: vi.fn(), tapBank() {},
}))
vi.mock('../../src/studio/camera', () => ({ mountRoom: () => engine }))

// The labels on the Room's map: dots, then names, then one open at a time.
describe('the Room’s labels', () => {
  let RoomOverview
  let onScreen
  let finishPeek
  let context
  beforeEach(async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
    vi.stubGlobal('WebGL2RenderingContext', class {})
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback) { onScreen = isIntersecting => act(() => callback([{ isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 }])) }
      observe() {}
      disconnect() {}
    })
    context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})
    // jsdom refuses to capture a pointer it isn't tracking, and fireEvent's are never tracked.
    vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(() => {})
    engine.peek.mockReset().mockImplementation(() => new Promise(resolve => { finishPeek = () => act(async () => resolve(true)) }))
    engine.start.mockReset().mockReturnValue(true)
    engine.drag.mockClear()
    onScreen = undefined
    window.history.replaceState(null, '', '/')
    // The peek plays once per page load, so each test loads the page's modules afresh.
    vi.resetModules()
    ;({ RoomOverview } = await import('../../src/studio/Diorama'))
  })
  afterEach(() => context.mockRestore())

  const label = wall => document.querySelector(`.wall-label[data-wall=${wall}]`)
  const states = () => ['window', 'shelf', 'desk', 'screen', 'notebook'].map(wall => label(wall).dataset.state)
  const all = state => Array(5).fill(state)
  async function open() {
    render(<RoomOverview onOpen={vi.fn()} />)
    await waitFor(() => expect(onScreen).toBeTypeOf('function'))
  }

  it('shows dots until the room has swung, then their names', async () => {
    await open()
    expect(states()).toEqual(all('dot'))
    onScreen(true)
    await waitFor(() => expect(engine.peek).toHaveBeenCalled())
    expect(states()).toEqual(all('dot'))
    await finishPeek()
    expect(states()).toEqual(all('name'))
  })

  it('slides out the book being read while the shelf is pointed at, and puts it back', async () => {
    const { CURRENT_READ } = await import('../../src/data/room')
    await open()
    fireEvent.pointerEnter(label('shelf'), { pointerType: 'mouse' })
    expect(engine.stir).toHaveBeenLastCalledWith('shelf', CURRENT_READ.id)
    fireEvent.pointerLeave(label('shelf'), { pointerType: 'mouse' })
    expect(engine.stir).toHaveBeenLastCalledWith()
  })

  it('moves the helmet when the book being read isn’t on the shelf', async () => {
    fetch.mockImplementation(async () => Response.json({ reading: { title: 'Another book' } }))
    await open()
    fireEvent.pointerEnter(label('shelf'), { pointerType: 'mouse' })
    await waitFor(() => expect(engine.stir).toHaveBeenLastCalledWith('shelf', 'helmet'))
  })

  it('names them at once when the swing won’t play', async () => {
    await open()
    onScreen(false)
    expect(states()).toEqual(all('name'))
  })

  it('names them when the visitor turns the room first', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Turn left' }))
    expect(states()).toEqual(all('name'))
  })

  it('opens one at a time, for a mouse, and hides them all on a wall', async () => {
    await open()
    onScreen(false)
    fireEvent.pointerEnter(label('shelf'), { pointerType: 'mouse' })
    expect(states()).toEqual(['name', 'open', 'name', 'name', 'name'])
    fireEvent.pointerEnter(label('desk'), { pointerType: 'mouse' })
    expect(states()).toEqual(['name', 'name', 'open', 'name', 'name'])
    fireEvent.pointerLeave(label('desk'))
    fireEvent.pointerEnter(label('window'), { pointerType: 'touch' })
    expect(states()).toEqual(all('name'))

    fireEvent.pointerEnter(label('shelf'), { pointerType: 'mouse' })
    fireEvent.click(label('shelf'))
    expect(states()).toEqual(all('off'))
    // It left with the mouse still on it.
    fireEvent.click(screen.getByRole('button', { name: 'Room overview' }))
    // The focus comes back to it, which jsdom always takes for the keyboard's.
    await waitFor(() => expect(label('shelf')).toHaveFocus())
    fireEvent.blur(label('shelf'))
    expect(states()).toEqual(all('name'))
  })

  it('turns the room when a drag begins on a label', async () => {
    await open()
    onScreen(false)
    const press = { isPrimary: true, button: 0, clientX: 100, clientY: 100 }
    fireEvent.pointerDown(label('desk'), press)
    fireEvent.pointerMove(label('desk'), { clientX: 103, clientY: 100 })
    expect(engine.start).not.toHaveBeenCalled()
    fireEvent.pointerMove(label('desk'), { clientX: 120, clientY: 100 })
    expect(engine.start).toHaveBeenCalledTimes(1)
    expect(engine.start.mock.calls[0][0].clientX).toBe(100)
    expect(document.querySelector('.model-view')).toHaveAttribute('data-turning')
    fireEvent.pointerUp(document.querySelector('.model-view canvas'))
    expect(document.querySelector('.model-view')).not.toHaveAttribute('data-turning')
    expect(label('desk').dataset.state).toBe('name')

    // A press let go of is over: moving across the label later doesn't turn anything.
    fireEvent.pointerDown(label('desk'), press)
    fireEvent.pointerUp(label('desk'), { clientX: 100, clientY: 100 })
    fireEvent.pointerMove(label('desk'), { clientX: 160, clientY: 100 })
    expect(engine.start).toHaveBeenCalledTimes(1)

    // Another finger lifting doesn't end the first one's press.
    fireEvent.pointerDown(label('desk'), { ...press, pointerId: 1 })
    fireEvent.pointerUp(label('desk'), { pointerId: 2 })
    fireEvent.pointerMove(label('desk'), { pointerId: 1, clientX: 160, clientY: 100 })
    expect(engine.start).toHaveBeenCalledTimes(2)
    fireEvent.pointerUp(document.querySelector('.model-view canvas'), { pointerId: 1 })

    // The right button turns nothing, and a drag the room refuses leaves the labels alone.
    fireEvent.pointerDown(label('desk'), { ...press, button: 2 })
    fireEvent.pointerMove(label('desk'), { clientX: 160, clientY: 100 })
    expect(engine.start).toHaveBeenCalledTimes(2)
    engine.start.mockReturnValue(false)
    fireEvent.pointerDown(label('desk'), press)
    fireEvent.pointerMove(label('desk'), { clientX: 160, clientY: 100 })
    expect(document.querySelector('.model-view')).not.toHaveAttribute('data-turning')
  })

  it('leaves a finger’s vertical swipe to the page, and shows the labels again when Safari cancels a drag', async () => {
    await open()
    onScreen(false)
    const touch = { isPrimary: true, button: 0, pointerId: 7, pointerType: 'touch' }
    const turning = () => document.querySelector('.model-view').hasAttribute('data-turning')
    fireEvent.pointerDown(label('desk'), { ...touch, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(label('desk'), { ...touch, clientX: 103, clientY: 120 })
    fireEvent.pointerMove(label('desk'), { ...touch, clientX: 140, clientY: 122 })
    expect(engine.start).not.toHaveBeenCalled()
    expect(turning()).toBe(false)
    fireEvent.pointerCancel(label('desk'), touch)

    // The cancel reaches the label because the canvas never got the touch.
    engine.end.mockClear()
    fireEvent.pointerDown(label('desk'), { ...touch, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(label('desk'), { ...touch, clientX: 120, clientY: 105 })
    expect(turning()).toBe(true)
    fireEvent.pointerCancel(label('desk'), touch)
    expect(turning()).toBe(false)
    expect(engine.end).toHaveBeenCalledTimes(1)

    // A mouse still tilts the room by dragging up or down.
    engine.start.mockClear()
    const mouse = { ...touch, pointerType: 'mouse' }
    fireEvent.pointerDown(label('desk'), { ...mouse, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(label('desk'), { ...mouse, clientX: 100, clientY: 130 })
    expect(engine.start).toHaveBeenCalledTimes(1)
    fireEvent.pointerUp(document.querySelector('.model-view canvas'), mouse)
    expect(turning()).toBe(false)
  })
})
