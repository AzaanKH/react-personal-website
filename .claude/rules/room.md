---
paths:
  - "src/pages/HomePage.jsx"
  - "src/components/room/**"
  - "src/studio/**"
  - "src/data/room.js"
  - "src/data/modelCredits.json"
  - "src/data/status.json"
  - "src/lib/roomSecrets.js"
  - "src/lib/roomLocation.js"
  - "src/lib/currentRead.js"
  - "src/lib/gameDay.js"
  - "src/lib/sun.js"
  - "src/lib/seattleTime.js"
  - "src/lib/windowPhotos.js"
  - "src/hooks/useWeather.js"
  - "public/room/**"
---

# The room and the 3D scene

The room is Home: the projects are on its screens and the interests are around it. What Home says beside it is in `home-projects.md`.

## Areas and links

- Areas are Projects (`desk`), TV and games (`screen`), Shelf, Seattle (`window`) and the notebook; `WALLS` orders them. The PC, keyboard, controller and headset live by the TV under "My setup" (`gear` in `data/room.js`). Desktop shows a collection beside the scene, phones above the content. Everything in the scene has an accessible control outside it, so the page also works with the static fallback.
- `studio/collections.js` maps hashes to the same places on every layout. **Keep old area links working** when changing the filters.
- `/#<object id>` (such as `/#ddia`) opens that object's card with its wall behind it; closing restores the collection hash with `replaceState`. An object id must never equal an element id on the page (a test checks).
- The notebook on the ottoman (`notebook`, "About & blog") is shut on the map and opens as the camera comes to it. `studio/notebook.js` draws its pages and turns from About to the blog (`/#blog`); `components/room/Notebook.jsx` has it all in full beside it. Only a choice made on the page plays the turning: a link, a swipe back, the other layout taking over and reduced motion skip it. Set nothing on a page smaller than 48px of its 720, or phones can't read it. A post's title gets three lines there.
- Shelf has one Favorites group for the movie and game cases. Keep `#shelf-movies` and `#shelf-games` as aliases for `#shelf-favorites`.
- Phones use one history entry per area.
- The peek (`usePeek` in `studio/useStudioRoom.js`) swings the room once per page load, on the map. A drag cancels it, and reduced motion or a reload skips it.

## Turning your head inside

- The inside view turns only so far each way (`left` and `right` in `insideViews`, `studio/framing.js`): the room has two real walls, and a full turn is mostly bare wall. Seen from outside, it turns all the way round.
- A drag past the limit meets resistance and eases back on release (`studio/softStop.js`). Under reduced motion it just stops.

## Projects on the screens

- Each project has its own screen: the two monitors, the two on the wall, and NotchRouter on the MacBook. `studio/projectScreens.js` makes them, and `projectScreens` in `studio/framing.js` says where each is. The camera view, the label and the hit target share one name, `screen-<slug>` (`screenOf`).
- A row, a label or the screen itself opens a project: the camera flies there and the panel shows its number and the way to the case study. Its address is `/#<slug>`, so a slug must not equal an object or collection id. `studio/useRoomProject.js` owns the history: opening adds an entry, going on to the next replaces it, and closing returns to the list it was opened from (the map's or the close-up's), with the focus on its row.
- Pointing at a row brings its screen forward and opens its label (`lit` in `studio/Diorama.jsx`, `point` in `studio/camera.js`), and pointing at a screen marks its row. Without 3D a row is a link to the case study.
- **The demos** (`studio/projectDemos.js`, `draftDemo.js`, and `ask` in `macbook.js`) play once, after a click and once the camera is there (`demo` in `studio/camera.js`), in under five seconds (WCAG 2.2.2), and end on a frame that reads by itself, which is also what the screen shows at rest. A link, Back and reduced motion go straight to that frame. Set nothing on a screen smaller than 44px of its 1280, or phones can't read it.
- `studio/draftDemo.js` moves a cursor onto a button in a real screenshot. Retaking either screenshot means checking the button's position there. They are 260 KB, so they load when someone points at the project or opens it. Until then the screen shows `resting` (`data/projects.js`), a small copy of the demo's last frame that loads once the room has settled: retaking the compare screenshot means cutting it again (`TWO`, at the shape of `WIDTH` by `HEIGHT`).
- The MacBook stands in front of the monitors, so its lid folds down while another project is open (`demo` in `studio/camera.js`).
- The Home link sends `room-home` (`src/App.jsx`): the whole room, from outside and from its top. Back returns to the row instead.
- The labels over the canvas must be in the page when the room attaches to it: the camera finds them once (`bindPins`).
- An open project is always seen from outside the room: the inside view's canvas is another shape, which would squash it.

## The fantasy season on the TV

- The football collection plays the season as one drive down a field on the TV (`studio/seasonDrive.js`). `planDrive` in `lib/fantasySeason.js` turns weeks into yards. The regular season stops at the 10-yard line at most: only winning the title reaches the end zone.
- It follows the demos' rules: once, after a click, in under five seconds whatever the number of weeks or the speed of the machine (`DEADLINE`), ending on a frame that reads by itself, which a link, a swipe back and reduced motion go straight to. `studio/useSeasonDrive.js` connects the collection to the scene; leaving football puts the TV's game back. Only a click sets `play` in the location, and it's used up once, so Sleeper's next answer never plays it again.
- It's drawn 320 pixels wide and blown up. Set anything that has to be read at size 2 or more, and check a new letter has a glyph.

## The page on a computer

- From 1000px wide, the page is one grid (end of `studio/desktopRoom.css`): the room takes the whole height at the right, and the title, the résumé, the tour and the project list share the left column, on the map and in the close-ups, so the picture never changes sides. Close-ups and the inside view hide the title (it's still the `h1`) and keep that row in view.
- On the map the room fills the window under the header (`roomy` in `studio/camera.js`) and its controls are round icons in the bottom right corner. In a close-up its height leaves 92px for the toolbar. Either way it all fits without scrolling, and nothing scrolls the page on the way in or out.
- The bottom of the column lists the projects by name. While a label is pointed at, a note on what's behind it (`components/room/AreaNote.jsx`) takes their place, in the same cell so that nothing moves. The tour speaks from there too, so it covers nothing it talks about, and rings the labels rather than the canvas.
- Something in the area moves as well (`stir` in `studio/model.js`): the book being read slides out, the TV comes forward, the notebook's cover lifts, the city's lights all come on. One small thing each, back when the pointer leaves, and nothing under reduced motion. An open label is moved off it in `desktopRoom.css`.
- From 1000px wide, the room is seen from a little lower, which makes all of it bigger (`low` in `draw`, `studio/camera.js`). A style with scenery fits its own to that view: `broad` in `STAGE` (`lookRenderer.js`) frames it, `squeeze` in `lookSets.js` shortens the tallest parts, and `broad` in the shaders widens the sky. Phones have none of this. Check a change at 1000x560, 1440x900 and 1872x967: nothing may be cut off or sit under the room's buttons.
- The map has no turn buttons: drag it, or use the arrow keys with the canvas focused.

## The page on a phone

- Upright, the room runs from edge to edge (`--stage` in `studio/mobileRoom.css`), less on a shorter one. **The room is the focal point, and everything on Home fits one screen**, from the name to the résumé, wherever the page has about 550px: the `172px` in `--map` is the height of all the rest, so change it with them. `room.spec.js` checks that and that every control is 44px.
- The map's canvas is taller than the room's usual shape, and `draw` in `studio/camera.js` fits the room to it (`tall`): closer to the edges, and seen from a little higher.
- **Only the résumé is under the room.** The projects are behind the coral Projects label, whose close-up shows all five rows at once on a 390 by 664 page: its canvas gives up height for them (`data-focus=desk` in `mobileRoom.css`), and the camera comes nearer on so wide a canvas (`near`).
- On its side, or without 3D (`data-flat`), the projects are a dock, one row of icons (`home-projects.md`). The room's controls are round icons over the picture's empty bottom corners (under it on its side): the door at the left, then the tour and Style at the right. The door is named for four seconds after the peek, once per page load, and always inside. Reset shows only once the room has been turned (`turned` in `studio/Diorama.jsx`).
- The server doesn't know it's a phone, so the HTML is the desktop's. The end of `mobileRoom.css` puts its parts where the app will, upright and on its side: change both together (`pages.spec.js` compares them).
- A touch that starts within 24px of the screen's edge doesn't turn it, on a label either (`atEdge` in `studio/Diorama.jsx`): that's where Safari's swipe back begins.
- An open project trims its picture above and below (`--seen`) so its first button stays in view. The project's screen and the strip Replay sits on are never trimmed. In windows under 660px tall, and on a phone on its side, the buttons also come before the words.

## Labels

- Everything in the room has one kind of label, `studio/SceneLabel.jsx` (`.scene-label` in `studio.css`), black and coral in both themes. The round marks on objects use the same colours (`--label-*`), and the blueprint look sets its own navy and white ones. Buttons keep the site's accent in every look.
- The map's five labels (`OverviewPins` in `studio/Diorama.jsx`) are dots until the peek is over, then their names pop out. **Anything that skips the peek must also end the wait** (`due` and `skip` from `usePeek`), or they stay dots. Pointing at one, or reaching it with the keyboard, opens its second line (`hint` in `WALLS`), one at a time.
- They are the only way from the map to its areas, so unlike the marks on objects they are real buttons, in a landmark, and on a computer, leaving an area returns the focus to its label once the camera has landed (`arrive` in `studio/camera.js`): on the way the label is hidden, and can't take it. On a phone it goes to the page's heading. Projects sits on the desk's edge, clear of the screens, which can be pressed too.
- `studio/labels.js` keeps them off each other. For the map's five, and on a canvas under 280px wide, it tries other arrangements before it leaves one out. From inside, they stay above the buttons over the picture's bottom (`covered` in `studio/camera.js`).
- Names stay visible at rest: they are the way around the room, and phones have no hover. The labels in the close-ups have no entrance.
- A drag that begins on a label or a mark turns the room (`useDragThrough`). Spread it on any new button over the canvas. A finger moving up or down is left to the page, and the drag's end is listened for on `window`: iOS Safari can cancel the touch before the canvas has it, which once left all four labels hidden.

## The scene is built once per page load

- `useStudioRoom` puts the engine and canvas in `studio/keptRoom.js` as soon as they're built, and whatever shows the room next re-attaches them: the next visit to Home, or its other layout when the window crosses the phone breakpoint. **Anything new a page changes in the room must be undone in `reset`** (`studio/camera.js`).
- The canvas isn't React's: it is appended to an empty `.model-canvas` host, whose handlers catch its bubbling events.
- **A swipe back jumps** (`browserMoved` in `lib/history.js`): Safari has already drawn the page, so the phone layout passes `still` to `focus`, which also takes the canvas's new size at once. Flying showed the close-up again over the map.
- What shows the room next renders before the old one unmounts, so the room stays in `keptRoom.js` while it's on screen. Without that, the next one can't know a room is coming, and shows the lamp or builds a second one.
- When the WebGL context is lost, the page shows the still picture, and the next page or layout to show the room builds a new one. So does a change of season.
- The room never waits for weather: it starts from Seattle's calendar and clock, and a late forecast updates the sky and lights in place.
- The first build waits for `usePageEntered()`. A desk lamp covers waits over 300 ms; its timer sits on `#root` so it survives React replacing the prerendered page.
- The shadow map is redrawn only when something that casts a shadow has moved, come or gone (`castShadows` in `studio/camera.js`). Moving a light, or changing a mesh's shape in place, needs `shadowMap.needsUpdate`.
- Whatever changes the room must end in `draw()` (`studio/camera.js`). Call `soon()`, which runs it once before the next paint, however many changes ask. Call `draw()` itself only for what can't wait: a canvas just resized, a new theme or style, and code already running in a frame.
- `studio/shelfLayout.js` holds the shelf positions shared by the geometry and the hit targets.

## Looks

- `studio/looks.js` lists the ways the room can be drawn. Visitors start on `clay` and choose another from the Style button in the room's toolbar (`LookMenu.jsx`); the choice is kept in `localStorage['room_look_v1']`. The button wears the styles' colours, and light runs round it once per page load, after the peek, until the visitor has chosen a style. `?look=anime`, `?sky=snow` (`SKIES`) and `?season=fall` (`SEASONS`) override the choice, the live weather and the season, in builds too, and are never saved.
- **Weather.** Every look but blueprint shows it around the room: `weather` in the shaders draws the sky and what falls, and `coat` in `lookRenderer.js` whitens or wets the scenery's upward faces. Check a change in all five skies, by day and by night: `npm run looks -- "home anime"`.
- **Season.** The anime look's tree and what falls from it follow the season the room was built with (`TREE` in `lookSets.js`): blossom, green, red, then bare.
- Lettering in a set (`lettering` in `lookSets.js`) is sized in the room's units, about 43px each on a laptop and 21px on a phone, so keep it above .44.
- Each look puts the room somewhere: `lookSets.js` adds what's around it and repaints its walls and floor, `lookShaders.js` draws the backdrop and the style, and `lookRenderer.js` runs both. Furniture and card objects never move, except in the blueprint's overview, where `shift` moves the labels too. Changing look never rebuilds the room, and `clay` skips all of it.
- Scenery goes in a set's `left` or `back` group if it stands behind that wall, so it leaves when the wall does, and in `outside` otherwise, which shows only with the whole room in view.
- Anime and pixel redraw at rest (`LIVELY`, 12 and 4 frames a second), only on screen with the whole room in view, and never under reduced motion. The menu's Moving scenery switch stops them (WCAG 2.2.2).
- At rest, Anime runs only its last pass over the room as last drawn (`breathe` in `lookRenderer.js`). **Whatever changes the room must end in `draw()`**, or it doesn't show. Pixel's set moves too, so it draws everything.
- After three slow frames in a row the scenery stops, whatever the switch says (`createStamina` in `studio/pace.js`): without a GPU it held up every click by most of a second. The switch keeps to the visitor's choice, and a note beside it says why nothing moves. Whatever draws the room next tries one frame more, unless the switch is off.
- Pixel matches its colours on a target with one pixel per square, then blows that up (`pixelScreen`). In GLSL, `smoothstep` with its first edge above its second is undefined: write `1. - smoothstep(low, high, x)`.
- A new style comes down over a picture of the old one (`cover` in `studio/camera.js`), like the site's theme. The labels hide meanwhile, as each style puts them elsewhere. Reduced motion switches at once. Its shaders are compiled first (`warm` in `lookRenderer.js`), from when the panel opens, and the wipe waits for the graphics card to have drawn it: without that, the first change froze and then jumped.
- Draw through `looks.render`, not `renderer.render`, and call `looks.dress()` after adding a mesh late, or it has no outline.
- Screens, posters and spines (a basic material with a map) return to their own colours in close-ups, so they stay readable.

## Header padding

The room runs under the header: HomePage sets `data-room` on `#main`, and the CSS drops the top padding. Don't use `#main:has(.room-page)` (iOS Safari kept the match a frame too long and drew the next page 66px too high) or a negative margin (the phone room's sticky bar measures from inside that padding).

## Cards (`components/room/InspectCard.jsx`)

- All content is in `src/data/room.js`: walls, objects, secrets. Every poster opens a card too; `mediaObject` and `gameObject` build one from an `interests.json` entry or a Steam game.
- A shelf object with a `source` key (`movies:tmdb:155`, `games:steam:1245620`) **is** that entry's card wherever it is opened from. A test checks every `source` matches an entry.
- A game's card opened from its tile shows the tile's small picture at full size, and swaps once the large one has loaded (`PosterStage`). The shelf games (`smg2`, `tft`) have no `small`: the 3D shelf has already loaded their large cover.
- A card opened by tap focuses the dialog itself, because iOS Safari drew a focus ring on Close. From the keyboard, focus goes to Close.
- The 3D stage mounts after the 320ms `room-card-in` animation.
- Every 3D card draws with one renderer, which `stages/viewer.js` keeps between cards. Making one per card blocked the page for each, and its context lived until garbage collection. So `dispose` must free everything a card put on the GPU, and the canvas isn't React's.
- **iOS bars under an open card.** Safari takes the status bar colour from a fixed, opaque element at the top, inside the dialog when one is open. So the card renders `.room-dialog-bar` and animates `.room-dialog-inner`: a transform on the dialog itself would unpin the bar. A second, thin band does the same for the bottom toolbar, keyed on the system theme: Safari reads that edge again only for a new element, so without the key the toolbar keeps the old theme's colour until the card closes. Don't dim `html`/`body` as well (it doubles), and the backdrop doesn't fade on touch (it left a hard-edged band).
- The cap and helmet have two models: `model.src` for the card, and `model.shelf`, simplified, with 256px textures, for the shelf. Remake the small one when the full one changes (gltf-transform: `weld`, `simplify`, `textureCompress`, `meshopt`).
- Models need author, source, licence and edits in `src/data/modelCredits.json`; the cards show them.

## Secrets (`lib/roomSecrets.js`)

- Six, kept in `localStorage['room_secrets_v1']`; hints are in `room.js`. Finding all six POSTs once to `/api/finishers`.
- The PC's games list does not count for the console secret.
- The found-a-secret toast renders inside an open modal card, and on the body otherwise.

## Live details

- **Currently reading** (`lib/currentRead.js`) starts from `status.json`, which is also the fallback when `/api/reading` fails. A null answer leaves every cover in the grid.
- **Window photos** are shown as shot. `lib/windowPhotos.js` lists them, and picks the one that suits Seattle's time (day, dusk or night) until someone clicks, so don't tint one to match the hour. A photo with no time of its own, or not from Seattle, comes up only by clicking.
- **Game day** (`lib/gameDay.js`) uses Sleeper's undocumented schedule, which has a date and status but no kickoff time or score. To fake a game in dev, use the break-ui switch.
