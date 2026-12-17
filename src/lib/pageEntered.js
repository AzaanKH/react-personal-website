import { createContext, use } from 'react'

// A promise that resolves once the page's enter transition has finished, or null when
// there's nothing to wait for (a direct visit, where the page doesn't fade in). Heavy
// setup that blocks the main thread, like mounting the 3D room, waits for it: started
// during the fade, it froze the page blank for most of it on a phone.
export const PageEnteredContext = createContext(null)

export function usePageEntered() {
  return use(PageEnteredContext)
}
