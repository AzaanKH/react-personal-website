// A contents link ("In this post", the reading rail) to a section of a post.
// Scrolls without touching the URL: a hash change fires `popstate`, which App treats as
// navigation. Focus follows, so keyboard and screen reader users land in the section.
export function scrollToHeading(event, id) {
  event.preventDefault()
  const target = document.getElementById(id)
  if (!target) return
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
  target.setAttribute('tabindex', '-1')
  target.focus({ preventScroll: true })
}
