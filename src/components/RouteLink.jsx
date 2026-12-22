import { goBack } from '../lib/history'
import { isPlainLeftClick, locationPath } from '../lib/routes'

// A real <a href> (so middle-click, "open in new tab", and crawlers work) that
// performs client-side navigation on a plain click. Pass `slug` with to="blog" to link a post,
// and `hash` for a place on the page (to="room" hash="ddia" opens that object's card).
// `back` makes a link to the page the visitor just came from go back in history instead of
// adding an entry (App records that page as `back` in each entry's state), so "All
// projects" and the browser's Back button land in the same place, and Forward still works.
// React 19 passes `ref` as a regular prop, so no forwardRef is needed.
export default function RouteLink({ to, slug, hash, back = false, onNavigate, onClick, children, ...props }) {
  const href = locationPath({ page: to, slug }) + (hash ? `#${hash}` : '')
  const handleClick = (event) => {
    onClick?.(event)
    if (event.defaultPrevented || !isPlainLeftClick(event)) return

    event.preventDefault()
    if (back && window.history.state?.back === href) goBack()
    else onNavigate(to, slug, hash ? { hash } : undefined)
  }

  return (
    <a href={href} onClick={handleClick} {...props}>
      {children}
    </a>
  )
}
