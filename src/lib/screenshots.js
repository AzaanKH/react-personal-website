import { hasPicture } from '../studio/pictures'
import { smallerSource } from './posters'

// The small copy of a project's screenshot, unless the room's monitor already has the full one.
export const smallShot = (shot, sizes) => (hasPicture(shot.src) ? {} : smallerSource(shot, sizes))

// What the card under the cursor on /projects asks for, so it can be loaded ahead.
export const PREVIEW_WIDTH = 280
export const previewSource = (shot) => ({ src: shot.src, ...smallShot(shot, `${PREVIEW_WIDTH}px`) })
