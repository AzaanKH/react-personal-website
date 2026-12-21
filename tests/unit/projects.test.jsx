import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../../src/App'
import ErrorBoundary from '../../src/components/ErrorBoundary'
import { projects } from '../../src/data/projects'
import { routes } from '../../src/lib/routes'

const root = path.resolve(import.meta.dirname, '../..')

describe('project links', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
  })

  it('gives every project a unique URL-safe slug that no screenshot path uses', () => {
    const slugs = projects.map((project) => project.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    // public/projects/<name> and dist/projects/<slug>.html would be served at one path.
    const taken = readdirSync(path.join(root, 'public/projects')).map((name) => name.replace(/\.[^.]+$/, ''))
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      expect(taken).not.toContain(slug)
    }
  })

  it('shows the linked project as its own page on a direct visit, with its own title', async () => {
    window.history.replaceState(null, '', '/projects/paxos')
    render(<App />)

    expect(await screen.findByRole('heading', { level: 1, name: 'Paxos Replicated State Machine' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: /case study/i })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'Projects' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'NotchRouter' })).toBeNull()
    expect(document.title).toBe('Paxos Replicated State Machine | Projects | Azaan Khalfe')
    // Paxos is last: a previous link and no next.
    const pager = screen.getByRole('navigation', { name: 'More projects' })
    expect(within(pager).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([`/projects/${projects.at(-2).slug}`])
  })

  it('lists every project, each row opening its page; All projects goes back in history', async () => {
    const user = userEvent.setup()
    window.history.replaceState(null, '', '/projects')
    render(<App />)
    await screen.findByRole('heading', { level: 1, name: 'Projects' })
    const entries = window.history.length

    const rows = within(screen.getByRole('navigation', { name: 'Project index' })).getAllByRole('link')
    expect(rows.map((row) => row.getAttribute('href'))).toEqual(projects.map(({ slug }) => `/projects/${slug}`))
    // Each row names its hover card (components/HoverPreview.jsx).
    expect(rows.map((row) => row.dataset.preview)).toEqual(projects.map(({ slug }) => slug))

    await user.click(rows[1])
    expect(window.location.pathname).toBe(`/projects/${projects[1].slug}`)
    expect(window.history.length).toBe(entries + 1)
    const title = await screen.findByRole('heading', { level: 1, name: projects[1].name })
    await waitFor(() => expect(title).toHaveFocus())

    const back = vi.spyOn(window.history, 'back')
    await user.click(screen.getByRole('link', { name: 'All projects' }))
    expect(back).toHaveBeenCalled()
  })

  it('links All projects to the list when the visitor arrived elsewhere', async () => {
    const user = userEvent.setup()
    window.history.replaceState(null, '', '/projects/devenv-mcp')
    render(<App />)
    await screen.findByRole('heading', { level: 1, name: 'DevEnv MCP Server' })
    const back = vi.spyOn(window.history, 'back')

    await user.click(screen.getByRole('link', { name: 'All projects' }))
    expect(back).not.toHaveBeenCalled()
    expect(window.location.pathname).toBe('/projects')
    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument()
  })

  it('returns focus to the row of the project just read', async () => {
    const user = userEvent.setup()
    window.history.replaceState(null, '', '/projects/start-sit')
    render(<App />)
    await screen.findByRole('heading', { level: 1, name: 'Start/Sit Predictor' })

    await user.click(screen.getByRole('link', { name: 'All projects' }))
    const index = await screen.findByRole('navigation', { name: 'Project index' })
    const row = within(index).getAllByRole('link').find((link) => link.dataset.preview === 'start-sit')
    await waitFor(() => expect(row).toHaveFocus())
  })

  it('shows the list for an unknown project', async () => {
    window.history.replaceState(null, '', '/projects/nope')
    render(<App />)

    await screen.findByRole('heading', { level: 1, name: 'Projects' })
    expect(screen.queryByRole('heading', { level: 3, name: /case study/i })).toBeNull()
    expect(document.title).toBe(routes.projects.title)
  })
})

describe('selected work on Home', () => {
  it('links the featured projects, the full list, and contact', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
    render(<App />)
    const section = await screen.findByRole('region', { name: 'Selected work' })
    const selected = projects.filter((project) => project.featured)
    // Two at most: more would repeat /projects. The Draft Assistant leads.
    expect(selected.map(({ slug }) => slug)).toEqual(['draft-assistant', 'notchrouter'])

    const links = within(section).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/projects', ...selected.map(({ slug }) => `/projects/${slug}`), '/contact'])
    expect(links[0]).toHaveTextContent(`All ${projects.length} projects`)
    selected.forEach((project, i) => {
      expect(links[i + 1]).toHaveTextContent(project.name)
      expect(links[i + 1]).toHaveTextContent(project.featured.result)
    })
  })
})

describe('deploy config', () => {
  const toml = readFileSync(path.join(root, 'netlify.toml'), 'utf8')

  it('has a Netlify rewrite for every page and for project and post links', () => {
    for (const { path: pagePath } of Object.values(routes)) {
      if (pagePath !== '/') expect(toml).toContain(`from = "${pagePath}"`)
    }
    expect(toml).toContain('from = "/projects/*"')
    expect(toml).toContain('from = "/blog/*"')
  })

  it('301s every old page URL (a route alias) to the page it became', () => {
    for (const { path: pagePath, aliases = [] } of Object.values(routes)) {
      for (const alias of aliases) {
        expect(toml, alias).toMatch(new RegExp(`from = "${alias}"\\s+to = "${pagePath}(#[a-z]+)?"\\s+status = 301`))
      }
    }
  })

  // The build checks this too (on the built page); this catches it at `npm test`.
  it('allows the inline theme script in the Content-Security-Policy by its hash', () => {
    const html = readFileSync(path.join(root, 'index.html'), 'utf8').replace(/\r\n/g, '\n')
    const [, themeScript] = /<script>([\s\S]*?)<\/script>/.exec(html)
    const hash = createHash('sha256').update(themeScript).digest('base64')
    expect(toml).toContain(`'sha256-${hash}'`)
  })

  it('ships a robots.txt that points at the sitemap', () => {
    expect(existsSync(path.join(root, 'public/robots.txt'))).toBe(true)
    expect(readFileSync(path.join(root, 'public/robots.txt'), 'utf8')).toContain('Sitemap: https://azaankhalfe.netlify.app/sitemap.xml')
  })
})

describe('ErrorBoundary', () => {
  const Broken = () => {
    throw new Error('boom')
  }

  it('replaces a page that throws with a heading and a reload button', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<ErrorBoundary><Broken /></ErrorBoundary>)

    expect(screen.getByRole('heading', { level: 1, name: /something broke/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload the page' })).toBeInTheDocument()
  })

  it('keeps the rest of the page when a section throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <>
        <ErrorBoundary compact><Broken /></ErrorBoundary>
        <p>Still here</p>
      </>,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('This section failed to load')
    expect(screen.getByText('Still here')).toBeInTheDocument()
  })
})
