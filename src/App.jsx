import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { AnimatePresence, domAnimation, LazyMotion, MotionConfig } from 'motion/react'
import { useDarkMode } from './hooks/useDarkMode'
import Navigation from './components/Navigation'
import { StudioContext } from './studio/context'
import { readLook, readSeason, saveLook } from './studio/looks'
import ErrorBoundary from './components/ErrorBoundary'
import PageTransition from './components/PageTransition'
import HomePage from './pages/HomePage'
import ProjectsPage from './pages/ProjectsPage'
import BlogPage from './pages/BlogPage'
import BlogPostPage from './pages/BlogPostPage'
import AboutPage from './pages/AboutPage'
import ContactPage from './pages/ContactPage'
import RoomPage from './pages/RoomPage'
import { getPost } from './lib/posts'
import { getProject } from './data/projects'
import { browserMoved, goBack } from './lib/history'
import {
  applyMetadata,
  applyPageMetadata,
  getPostMetadata,
  getProjectMetadata,
  locationPath,
  parseLocation,
} from './lib/routes'

const pages = {
  home: HomePage,
  projects: ProjectsPage,
  blog: BlogPage,
  about: AboutPage,
  room: RoomPage,
  contact: ContactPage,
}

function browserRoute() {
  return { ...parseLocation(window.location.pathname), roomReturn: window.history.state?.roomReturn }
}

// `initialPath` is set only by the build-time prerender (entry-server.jsx), where there
// is no window; in the browser the route comes from the address bar.
export default function App({ initialPath }) {
  // { page, slug }: slug is set on /blog/<slug> (a post) and /projects/<slug> (a project).
  const [route, setRoute] = useState(() => initialPath == null ? browserRoute() : parseLocation(initialPath))
  const { page: activePage, slug } = route
  const postSlug = activePage === 'blog' ? slug : null
  // A project is a page of its own (its own transition, scroll reset and heading focus).
  const projectSlug = activePage === 'projects' && slug && getProject(slug) ? slug : null
  const { theme, resolvedTheme, setTheme } = useDarkMode()

  const mainRef = useRef(null)
  // Where each history entry was scrolled to, by the `id` in its state. <main> is the
  // scroller, so the browser doesn't restore it on Back and Forward.
  const scrolls = useRef(new Map())
  const entry = useRef(null)
  // Only move focus after in-app navigation, never on the initial page load.
  const [hasNavigated, setHasNavigated] = useState(false)
  // Keep author controls off public pages. Opt in locally with ?seasons=1.
  const [preview] = useState(() => import.meta.env.DEV && typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('seasons') === '1')
  const [season, setSeason] = useState(readSeason)
  // How the 3D room is drawn: { look, moving, sky } (studio/looks.js).
  const [style, setStyle] = useState(readLook)
  const setLook = (change) => {
    setStyle({ ...style, ...change })
    saveLook(change)
  }
  const isDark = resolvedTheme === 'dark'
  const PageComponent = postSlug ? BlogPostPage : pages[activePage]

  useEffect(() => {
    const current = parseLocation(window.location.pathname)
    const canonicalPath = locationPath(current)

    if (window.location.pathname !== canonicalPath) {
      // Preserve collection links such as /interests#gaming, now /room#gaming.
      window.history.replaceState(current, '', canonicalPath + window.location.hash)
    }
  }, [])

  useEffect(() => {
    const post = postSlug && getPost(postSlug)
    const project = activePage === 'projects' && slug && getProject(slug)
    if (post) applyMetadata(getPostMetadata(post))
    else if (project) applyMetadata(getProjectMetadata(project))
    else applyPageMetadata(activePage)
  }, [activePage, slug, postSlug])

  useEffect(() => {
    entry.current = window.history.state?.id
    const handlePopState = (event) => {
      const swiped = browserMoved(event)
      scrolls.current.set(entry.current, mainRef.current.scrollTop)
      entry.current = window.history.state?.id
      const next = { ...browserRoute(), swiped }
      // The Room scrolls to its own areas.
      if (next.page !== 'room') next.scroll = scrolls.current.get(entry.current)
      const follow = () => {
        setHasNavigated(true)
        setRoute(next)
      }
      // Before Safari takes away its picture of the page.
      if (swiped) flushSync(follow)
      else follow()
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  // `replace` swaps the URL without a history entry or a focus move.
  // `hash` is read by the page it lands on (/room#ddia opens that book's card).
  const navigateToPage = useCallback((page, nextSlug = null, { replace = false, hash = '' } = {}) => {
    if (!pages[page]) return
    if (page === activePage && nextSlug === slug) {
      // Same page, new place on it: a real fragment change, so the page's hashchange
      // listener sees it (RoomPage opens the card it names).
      if (hash && window.location.hash !== `#${hash}`) window.location.hash = hash
      // A link to Home with a project open (HomePage.jsx) goes back to the room.
      else if (window.history.state?.open) goBack()
      return
    }

    const next = { page, slug: nextSlug }
    // Keep a route back to the original room entry and its selected collection.
    if (['projects', 'about', 'contact'].includes(page)) {
      if (activePage === 'room') {
        next.roomReturn = { hash: window.location.hash.slice(1), steps: 1 }
      } else if (route.roomReturn) {
        const { hash, steps } = route.roomReturn
        next.roomReturn = { hash, steps: replace ? steps : steps + 1 }
      }
    }
    const url = locationPath(next) + (hash ? `#${hash}` : '')
    if (replace) {
      window.history.replaceState({ ...next, id: entry.current }, '', url)
    } else {
      // Where this entry was reached from, for RouteLink's `back`.
      scrolls.current.set(entry.current, mainRef.current.scrollTop)
      entry.current = Date.now()
      window.history.pushState({ ...next, id: entry.current, back: window.location.pathname + window.location.hash }, '', url)
      setHasNavigated(true)
    }
    setRoute(next)
  }, [activePage, slug, route.roomReturn])

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <div
          className="relative h-dvh overflow-hidden"
          style={{
            backgroundColor: 'var(--color-bg)',
            transition: 'background-color 0.2s ease',
          }}
        >
          <a href="#main" className="skip-link">
            Skip to content
          </a>

          {/* Grain texture overlay */}
          <div
            className="fixed inset-0 -z-10 grain-overlay"
            style={{
              opacity: isDark ? 0.03 : 0.02,
              transition: 'opacity 0.2s ease',
            }}
          />

          {/* Subtle accent gradient — top-right corner wash */}
          <div
            className="fixed inset-0 -z-10 pointer-events-none"
            style={{
              background: isDark
                ? 'radial-gradient(ellipse 60% 50% at 80% 10%, rgba(224, 122, 95, 0.06) 0%, transparent 70%)'
                : 'radial-gradient(ellipse 60% 50% at 80% 10%, rgba(196, 93, 62, 0.05) 0%, transparent 70%)',
              transition: 'background 0.2s ease',
            }}
          />

          <Navigation activePage={activePage} roomReturn={route.roomReturn} onNavigate={navigateToPage} theme={theme} setTheme={setTheme} />

          {/* Page Content. <main> is the scroller (the shell is h-dvh and clipped), so the
              gutter is reserved here: short and long pages get the same width, and
              both-edges keeps content centred under the viewport-centred nav. */}
          <main
            ref={mainRef}
            id="main"
            tabIndex={-1}
            className="relative h-full overflow-y-auto scrollbar-gutter-both focus:outline-hidden"
          >
            <StudioContext.Provider value={{ dark: isDark, season, setSeason, preview, ...style, setLook }}>
              <AnimatePresence mode="wait" initial={false} custom={route.swiped}>
                <PageTransition key={postSlug ? `post:${postSlug}` : projectSlug ? `project:${projectSlug}` : activePage} focusHeading={hasNavigated} scroll={route.scroll}>
                  {/* Keyed by the transition's key (its parent), so a page that threw gets a
                      fresh start on the next navigation. */}
                  <ErrorBoundary>
                    <PageComponent onNavigate={navigateToPage} slug={slug} />
                  </ErrorBoundary>
                </PageTransition>
              </AnimatePresence>
            </StudioContext.Provider>
          </main>
        </div>
      </MotionConfig>
    </LazyMotion>
  )
}
