---
paths:
  - "src/pages/HomePage.jsx"
  - "src/pages/ProjectsPage.jsx"
  - "src/components/room/RoomDirectory.jsx"
  - "src/components/room/RoomProject.jsx"
  - "src/components/room/HomeIntro.jsx"
  - "src/components/projects/**"
  - "src/components/HoverPreview.jsx"
  - "src/data/projects.js"
  - "src/studio/home.css"
  - "src/studio/draftDemo.js"
  - "src/studio/macbook.js"
  - "src/studio/framing.js"
  - "src/studio/projectScreens.js"
  - "public/projects/**"
---

# Home and projects

## Data

- `src/data/projects.js` holds every project's copy, and its order is the order everywhere.
- `inRoom` holds what a project says on Home: a `subtitle` for its row, then a `summary`, one number (`stat`, `measure`) and, as `demo`, a sentence describing what its screen plays (the canvas's label).
- The numbers there must match the case studies (a test checks) and the résumé.
- A slug must not match a name under `public/projects/`, where the screenshots live (a test checks).

## Home

Home is the room, with the name, one line, a résumé button and the projects (`components/room/RoomDirectory.jsx`). On a computer it fits one screen without scrolling. Everything in the 3D scene, on both layouts, is in `room.md`.

- **The room is the way around, so nothing beside or under it repeats its labels.** The other areas are reached from their labels only. Visitors skipped the room when a second set of links offered them.
- **The projects are the priority**: their label is the coral one, each has its own screen in the room, and on a computer they are listed beside it. On an upright phone the only thing under the room is the résumé, and the projects are one tap away. On its side, or without 3D, a phone has them as a dock, one row of icons with subtitles for screen readers only. That CSS (`src/studio/home.css`) has `roomLocation.js`'s conditions, so the prerendered page gets it too.
- **Opening a project** flies to its screen and shows `components/room/RoomProject.jsx`. Focus moves to its title, then back to its row. Back from a case study returns to the open project.
- **Without 3D** (no JavaScript, no WebGL, a lost context) the rows are plain links to the case studies, which is also their `href`.
- A Home link pressed in a close-up shows the whole room again (`navigateToPage` in `src/App.jsx`).

## Projects

- `/projects/<slug>` pages are keyed in App like posts, so they get the page fade, a scroll reset and focus. Returning to the list focuses the row just read. An unknown slug shows the list.
- The picture that follows the cursor over a row (`components/HoverPreview.jsx`, rows set `data-preview`) is mouse-only and `aria-hidden`. Phones and tablets get a still in each row instead, and stills must not loop. The blog index uses the same component.
- Those stills use a 640px copy of the screenshot (`screenshot.small` in `data/projects.js`), unless the room already loaded the full one (`lib/screenshots.js`). Retaking a screenshot means remaking its `-640.webp`.
- In `components/projects/ProjectVisual.jsx` a caption sits in a bar under its screenshot, never over it, and the box is always 16:10, so take screenshots at that shape.
- Gallery screenshots open in the blog's lightbox (`Zoomable` in `components/blog/Figure.jsx`), never as a raw image in a new tab.
