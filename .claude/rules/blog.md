---
paths:
  - "src/posts/**"
  - "src/pages/BlogPage.jsx"
  - "src/pages/BlogPostPage.jsx"
  - "src/components/blog/**"
  - "src/lib/posts.js"
  - "src/lib/postMeta.js"
  - "src/lib/mdxComponents.js"
  - "src/lib/headingId.js"
  - "src/lib/scrollToHeading.js"
  - "src/hooks/usePostProgress.js"
  - "src/assets/blog/**"
  - "vite/blogPosts.js"
---

# Blog

## Writing a post

- Add `src/posts/<slug>.mdx`; the lowercase-kebab-case file name is the URL. `hello-mdx.mdx` is a draft template showing every feature.
- Frontmatter: `title`, `description` and `date` (a real YYYY-MM-DD) are required. `draft: true` and `preview: ../assets/blog/<slug>/<image>` (the picture shown over the post's row) are optional. `src/lib/postMeta.js` fails the build on a bad field.
- `#` renders as h2, because the post title is the page's one h1. External links open in a new tab. `<Callout title>` works without an import.
- Interactive components live in `components/blog/` and are imported by the post, so they ship in its chunk.
- Two headings may not produce the same id (the build fails).

## How it works

- `vite/blogPosts.js` provides `virtual:blog-posts`: frontmatter inlined, each body behind a lazy `import()`. **Don't go back to `import.meta.glob`**: it imports every file before any draft filter runs, so drafts were published as public chunks.
- Drafts show in dev and in tests. A build leaves them out, and fails if any chunk still contains one, for example because it was imported directly.
- On a post URL `main.jsx` awaits `post.ready()` first, so the prerendered text isn't swapped for "Loading…".
- Section links go through `lib/scrollToHeading.js`, which scrolls without changing the hash.
- Code is highlighted at build time (`rehype-highlight`, coloured by the `--code-*` tokens). No highlighter ships to the browser.
- Prose styling is `.post-prose` in `index.css`.

## Reading rail (`components/blog/PostRail.jsx`)

- Progress (`hooks/usePostProgress.js`) measures against `#main`, the page's scroller.
- From 75rem the post shifts right of a sticky rail; only its section tree scrolls on a short screen. Wide figures grow only to the post's column (`--post-room`).
- Below 75rem an accent line under the header fills instead, and posts with three or more sections show an "In this post" list.

`tests/unit/posts.test.jsx` renders every real post. `blog.test.jsx` mocks `lib/posts` for the routing flow.
