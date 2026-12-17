// The reading rail beside a post on wide screens (from 75rem; index.css): the post's
// title, its sections as a tree with the one being read highlighted, and how far through
// the post the reader is. Narrower screens get ReadingLine under the header instead.
// Progress comes from hooks/usePostProgress.js; the server render shows 0%.
import { useEffect, useRef } from 'react'
import { scrollToHeading } from '../../lib/scrollToHeading'

// Groups `###` subsections under the `#`/`##` section before them. A subsection before
// any section stands on its own.
function sectionTree(headings) {
  const sections = []
  for (const heading of headings) {
    const last = sections[sections.length - 1]
    if (heading.level === 3 && last) last.children.push(heading)
    else sections.push({ ...heading, children: [] })
  }
  return sections
}

function TreeLink({ heading, current }) {
  return (
    <a
      href={`#${heading.id}`}
      onClick={(event) => scrollToHeading(event, heading.id)}
      className="post-tree-link"
      aria-current={current ? 'location' : undefined}
    >
      <span className="post-tree-mark" aria-hidden="true">└</span>
      <span>{heading.text}</span>
    </a>
  )
}

export function PostRail({ title, headings, readingMinutes, progress, active }) {
  const sections = sectionTree(headings)
  const openSection = sections.find(
    (section) => section.id === active || section.children.some((child) => child.id === active),
  )
  const tree = useRef(null)

  // On a short screen the tree scrolls on its own (the title and meter stay put); keep the
  // section being read in view there. Only the tree moves (not scrollIntoView, which would
  // also scroll the page).
  useEffect(() => {
    const box = tree.current
    const link = box?.querySelector('[aria-current]')
    if (!link || box.scrollHeight <= box.clientHeight) return
    const edge = 24
    const view = box.getBoundingClientRect()
    const item = link.getBoundingClientRect()
    if (item.bottom > view.bottom - edge) box.scrollTop += item.bottom - view.bottom + edge
    else if (item.top < view.top + edge) box.scrollTop -= view.top + edge - item.top
  }, [active])

  const percent = Math.round(progress * 100)
  const minutesLeft = Math.ceil(readingMinutes * (1 - progress))
  const remaining = progress === 0 ? '' : progress === 1 ? ' · Finished' : ` · ${minutesLeft} left`

  return (
    <div className="post-rail">
      <div className="post-rail-inner">
        <p className="post-rail-title">{title}</p>

        {sections.length > 0 && (
          <nav aria-labelledby="post-rail-contents" className="post-rail-nav">
            <p id="post-rail-contents" className="eyebrow post-rail-label">Contents</p>
            <ol ref={tree} className="post-tree">
              {sections.map((section) => (
                <li key={section.id} data-open={section === openSection || undefined}>
                  <TreeLink heading={section} current={section.id === active} />
                  {section === openSection && section.children.length > 0 && (
                    <ol>
                      {section.children.map((child) => (
                        <li key={child.id}>
                          <TreeLink heading={child} current={child.id === active} />
                        </li>
                      ))}
                    </ol>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}

        <div>
          <div className="post-meter">
            <div
              className="post-meter-track"
              role="progressbar"
              aria-label="Reading progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <div className="post-meter-fill" style={{ clipPath: `inset(0 ${100 - progress * 100}% 0 0)` }} />
            </div>
            <span className="post-meter-value">{percent}%</span>
          </div>
          <p className="eyebrow post-rail-label mt-4">
            {readingMinutes} min read{remaining}
          </p>
        </div>
      </div>
    </div>
  )
}

// Below 75rem: a hairline under the header that fills as the post is read.
export function ReadingLine({ progress }) {
  return (
    <div className="post-reading-line" aria-hidden="true">
      <span style={{ transform: `scaleX(${progress})` }} />
    </div>
  )
}
