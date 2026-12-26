---
paths:
  - "src/pages/HomePage.jsx"
  - "src/pages/ProjectsPage.jsx"
  - "src/components/home/**"
  - "src/components/projects/**"
  - "src/components/HoverPreview.jsx"
  - "src/data/projects.js"
  - "src/studio/HomeRoom.jsx"
  - "src/studio/home.css"
  - "src/studio/draftDemo.js"
  - "src/studio/macbook.js"
  - "src/studio/framing.js"
  - "src/studio/projectScreen.js"
  - "public/projects/**"
---

# Home and projects

## Data

- `src/data/projects.js` holds every project's copy, and its order is the order everywhere. The first project is also the one on the Room's monitor.
- `inRoom` holds what a project says when it's opened in the Room and, as `demo`, a sentence describing what its screen plays (the canvas's label). `openFacts` merges it with `featured`.
- Projects with a `featured` entry get a card on Home. Feature two at most: Home introduces, `/projects` is the full list.
- The numbers on the cards must match the case studies (a test checks) and the résumé.
- A slug must not match a name under `public/projects/`, where the screenshots live (a test checks).

## Home

One screen, no scrolling (only 320px-wide phones need a little): name, one line, buttons and the project cards beside the 3D room.

- **Opening a project** flies the camera to where it lives (`featured.view`) and takes over the window: the Draft Assistant on the left monitor, NotchRouter in the MacBook. Details are in `components/home/OpenProject.jsx`.
- `studio/draftDemo.js` moves a cursor onto a button in a real screenshot. Retaking either screenshot means checking the button's position there.
- The Room opens all five projects the same way, with the same title, number and buttons (`components/room/RoomProject.jsx`; see `room.md`).
- **History.** Opening adds an entry with the same URL (`state.open`), so Back and iOS's edge swipe close it, and Back from a case study returns to the open project. Switching between the two projects replaces the entry. Focus moves to the project's title, then back to its card.
- **Without 3D** (no JavaScript, no WebGL, a lost context) the cards are plain links to the case studies, which is also their `href`.
- The Draft Assistant's second screenshot loads once the room has settled or someone points at the monitor (`HomeRoom.jsx`); it is 145 KB that nobody sees sooner.
- **Before any click** the room turns once, then the MacBook opens and "Needs review" pops up, shrinking to a dot after 4.7s (WCAG 2.2.2 allows five). Once per page load.
- Each project has a coral dot (`MARKERS` in `studio/HomeRoom.jsx`) that opens into the label the Room uses too (see `room.md`). Clicking it opens the project and dragging from it turns the room. Labels open one at a time. The shelf, TV and window are clickable only in the Room.
- **Layout.** The canvas is laid out as large as the window and scaled by `--fit`. Move it only through `--fit` and `--shift`: the CSS minifier merges a literal `transform` with `scale`/`translate` in the same rule and drops them. A `fitted` view in `studio/framing.js` pulls back until the monitor fits, by height too on a phone on its side.

## Projects

- `/projects/<slug>` pages are keyed in App like posts, so they get the page fade, a scroll reset and focus. Returning to the list focuses the row just read. An unknown slug shows the list.
- The picture that follows the cursor over a row (`components/HoverPreview.jsx`, rows set `data-preview`) is mouse-only and `aria-hidden`. Phones and tablets get a still in each row instead, and stills must not loop. The picture under the cursor leaves the page once it has faded, or it would keep animating unseen. The blog index uses the same component.
- Those stills use a 640px copy of the screenshot (`screenshot.small` in `data/projects.js`), unless Home's monitor already loaded the full one (`lib/screenshots.js`). Retaking a screenshot means remaking its `-640.webp`.
- In `components/projects/ProjectVisual.jsx` a caption sits in a bar under its screenshot, never over it, and the box is always 16:10, so take screenshots at that shape.
- Gallery screenshots open in the blog's lightbox (`Zoomable` in `components/blog/Figure.jsx`), never as a raw image in a new tab.
