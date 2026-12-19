import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../../src/App'
import { pageIds, routes } from '../../src/lib/routes'

function stubNetwork() {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ temp: 60, condition: 'Clear', icon: 'sun', text: 'Sunny' })))
}

const nav = () => screen.getByRole('navigation', { name: 'Main navigation' })
const navLink = (name) => within(nav()).getByRole('link', { name })


describe('navigation', () => {
  beforeEach(stubNetwork)

  it('renders real links for every page', () => {
    render(<App />)
    expect(navLink('AK Home')).toHaveAttribute('href', '/')
    for (const id of pageIds.filter((page) => !routes[page].navHidden)) {
      expect(navLink(routes[id].label)).toHaveAttribute('href', routes[id].path)
    }
    expect(navLink(routes.room.label)).toHaveAttribute('href', '/room')
    expect(within(nav()).queryByRole('link', { name: 'Interests' })).toBeNull()
    expect(within(nav()).getByRole('link', { current: 'page' })).toBe(navLink('Home'))
  })

  it('offers a skip link to the main content', () => {
    render(<App />)
    const skip = screen.getByRole('link', { name: 'Skip to content' })
    expect(skip).toHaveAttribute('href', '#main')
    expect(document.getElementById('main')).toBeInTheDocument()
  })

  it('navigates client-side, updates the URL and metadata, and focuses the new heading', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(navLink('Projects'))

    const heading = await screen.findByRole('heading', { level: 1, name: 'Projects' })
    expect(window.location.pathname).toBe('/projects')
    expect(document.title).toBe(routes.projects.title)
    expect(navLink('Projects')).toHaveAttribute('aria-current', 'page')
    await waitFor(() => expect(heading).toHaveFocus())
  })

  it('does not move focus on the initial page load', async () => {
    window.history.replaceState(null, '', '/contact')
    render(<App />)

    const heading = await screen.findByRole('heading', { level: 1 })
    expect(heading).not.toHaveFocus()
    expect(document.title).toBe(routes.contact.title)
  })

  it('follows browser back/forward via popstate', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(navLink('Contact'))
    await screen.findByRole('heading', { level: 1, name: /say/i })

    window.history.pushState(null, '', '/projects')
    fireEvent.popState(window)

    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument()
  })

  it('leaves modifier-clicks to the browser (open in new tab)', () => {
    render(<App />)
    const link = navLink('Projects')
    const notPrevented = fireEvent.click(link, { ctrlKey: true })

    expect(notPrevented).toBe(true)
    expect(window.location.pathname).toBe('/')
  })

  it('opens the mobile menu, keeps Contact available and restores focus on Escape', async () => {
    const user = userEvent.setup()
    render(<App />)
    const menu = within(nav()).getByRole('button', { name: 'Menu' })
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    await user.click(menu)
    expect(menu).toHaveAttribute('aria-expanded', 'true')
    expect(navLink('About')).toHaveAttribute('href', '/about')
    expect(navLink('Contact')).toHaveAttribute('href', '/contact')
    await user.keyboard('{Escape}')
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    expect(menu).toHaveFocus()
  })

  it('keeps the mobile menu open through a Safari tap and closes it on a press outside', async () => {
    const user = userEvent.setup()
    render(<App />)
    const menu = within(nav()).getByRole('button', { name: 'Menu' })
    await user.click(menu)
    await waitFor(() => expect(navLink('Home')).toHaveFocus())

    // Safari doesn't focus a tapped link, so the focused one blurs with no relatedTarget
    // before the click arrives. The menu must still be open for the click to land on it.
    fireEvent.blur(navLink('Home'), { relatedTarget: null })
    expect(menu).toHaveAttribute('aria-expanded', 'true')
    fireEvent.pointerDown(navLink('Projects'))
    expect(menu).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(navLink('Projects'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument()
    expect(menu).toHaveAttribute('aria-expanded', 'false')

    await user.click(menu)
    fireEvent.pointerDown(screen.getByRole('main'))
    expect(menu).toHaveAttribute('aria-expanded', 'false')
  })

  it('links to the About page from the home page', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(navLink('About'))
    expect(await screen.findByRole('heading', { level: 1, name: /the short version/i })).toBeInTheDocument()
    expect(within(screen.getByRole('main')).queryByText('About')).toBeNull()
    expect(window.location.pathname).toBe('/about')
    expect(document.title).toBe(routes.about.title)
    expect(screen.getByRole('heading', { level: 2, name: 'Experience' })).toBeInTheDocument()
    expect(navLink('About')).toHaveAttribute('aria-current', 'page')
  })

  it('keeps reading and game status in the Room and links Home directly to the Shelf', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(screen.queryByText(/currently reading/i)).toBeNull()
    expect(screen.queryByText(/Bellevue, WA/)).toBeNull()
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/.netlify/functions/weather'])

    const link = screen.getByRole('link', { name: 'Shelf' })
    expect(link).toHaveAttribute('href', '/room#view-shelf')
    await user.click(link)
    const book = await screen.findByRole('button', { name: /Currently reading.*Designing Data-Intensive Applications/ })
    expect(book).toHaveTextContent('Currently reading')
    await user.click(book)
    expect(await screen.findByRole('dialog')).toHaveAccessibleName('Designing Data-Intensive Applications')
  })

  it('links to projects from the home page', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('link', { name: /view projects/i }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument()
  })
})
