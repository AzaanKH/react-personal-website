import { MEDIA_SECTIONS, SHELF_GROUPS, WALLS } from '../data/room'
import { projects } from '../data/projects'
import { hashObject } from '../lib/roomLocation'

// Each address opens one collection, including links to the former long page.
export const collections = {
  screen: [
    { id: 'consoles', label: 'Consoles' },
    ...MEDIA_SECTIONS,
    { id: 'football', label: 'Fantasy football' },
  ],
  shelf: SHELF_GROUPS,
  desk: [{ id: 'setup', label: 'Setup & projects' }, { id: 'gaming', label: 'PC games' }],
  window: [],
}

export function collectionHash(view, group) {
  if (view === 'home') return ''
  if (view === 'desk' && group === 'projects') return '#desk-projects'
  if (!group || group === collections[view][0]?.id) return '#view-' + view
  return '#' + (view === 'shelf' ? 'shelf-' : '') + group
}

export function collectionLocation() {
  if (typeof window === 'undefined') return { view: 'home' }
  const object = hashObject()
  if (object) {
    const group = object.wall === 'shelf' ? SHELF_GROUPS.find(g => g.matches(object)).id : undefined
    return { view: object.wall, group }
  }
  const hash = window.location.hash
  if (hash === '#all-movies') return { view: 'screen', group: 'movies', expandMovies: true }
  // A project open on the desk (useRoomProject.js).
  const project = projects.find(({ slug }) => hash === '#' + slug)
  if (project) return { view: 'desk', group: 'projects', project: project.slug }
  if (hash === '#desk-projects') return { view: 'desk', group: 'projects' }
  for (const { id } of WALLS) {
    if (hash === '#' + id || hash === '#view-' + id) {
      return { view: id }
    }
    const group = collections[id].find(g => hash === collectionHash(id, g.id))
    if (group) return { view: id, group: group.id }
  }
  return { view: 'home' }
}
