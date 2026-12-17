import { Suspense, useRef } from 'react'
import { ArrowLeft } from 'lucide-react'
import RouteLink from '../components/RouteLink'
import { PostRail, ReadingLine } from '../components/blog/PostRail'
import { usePostProgress } from '../hooks/usePostProgress'
import { mdxComponents } from '../lib/mdxComponents'
import { scrollToHeading } from '../lib/scrollToHeading'
import { formatPostDate, getPost } from '../lib/posts'

function BackLink({ onNavigate }) {
  return (
    <RouteLink
      to="blog"
      back
      onNavigate={onNavigate}
      className="eyebrow hover-accent inline-flex items-center gap-2"
      style={{ color: 'var(--color-text-secondary)' }}
    >
      <ArrowLeft size={14} aria-hidden="true" /> All posts
    </RouteLink>
  )
}

const NO_HEADINGS = []

// Shown on posts long enough to need it, below 75rem (PostRail lists the sections on wider
// screens). The list comes from the post's frontmatter pass (lib/postMeta.js), so it
// renders with the header, before the body has loaded. Sections only; the rail also
// shows `###` subsections.
function PostContents({ headings: all }) {
  const headings = all.filter((heading) => heading.level !== 3)
  if (headings.length < 3) return null
  return (
    <nav aria-labelledby="post-contents" className="post-contents mx-auto mt-8 max-w-2xl">
      <p id="post-contents" className="eyebrow mb-4" style={{ color: 'var(--color-text-secondary)' }}>
        In this post
      </p>
      <ol className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
        {headings.map(({ id, text }, index) => (
          <li key={id} className="flex items-baseline gap-3 text-sm leading-6">
            <span className="kicker-number text-[0.65rem]" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <a
              href={`#${id}`}
              onClick={(event) => scrollToHeading(event, id)}
              className="hover-accent"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}

export default function BlogPostPage({ slug, onNavigate }) {
  const post = getPost(slug)
  const body = useRef(null)
  const { progress, active } = usePostProgress(body, post?.headings ?? NO_HEADINGS)

  // /blog/* is an SPA rewrite in netlify.toml, so unknown slugs land here, not on 404.html.
  if (!post) {
    return (
      <div className="page-shell max-w-2xl pt-4 md:pt-8 pb-12">
        <BackLink onNavigate={onNavigate} />
        <h1 className="display-heading post-title mt-8" style={{ color: 'var(--color-text)' }}>
          Post not found
        </h1>
        <p className="mt-6 text-base" style={{ color: 'var(--color-text-secondary)' }}>
          There&apos;s no post at this address. It may have moved or been unpublished.
        </p>
      </div>
    )
  }

  const { Content } = post

  return (
    <div className="post-layout page-shell">
      <ReadingLine progress={progress} />
      <PostRail
        title={post.title}
        headings={post.headings}
        readingMinutes={post.readingMinutes}
        progress={progress}
        active={active}
      />
      <article className="post-article mx-auto w-full max-w-2xl pt-4 md:pt-8 pb-16">
        <BackLink onNavigate={onNavigate} />
        {/* The header renders outside Suspense, so the h1 exists immediately for
            PageTransition to focus while the post body's chunk loads. */}
        <header className="mx-auto mt-8 max-w-2xl border-b pb-8" style={{ borderColor: 'var(--color-border)' }}>
          <p className="eyebrow flex flex-wrap gap-x-3 gap-y-1" style={{ color: 'var(--color-text-secondary)' }}>
            <time dateTime={post.date}>{formatPostDate(post.date)}</time>
            <span aria-hidden="true">·</span>
            <span>{post.readingMinutes} min read</span>
            {post.draft && <span style={{ color: 'var(--color-accent)' }}>Draft</span>}
          </p>
          <h1 className="display-heading post-title mt-5" style={{ color: 'var(--color-text)' }}>
            {post.title}
          </h1>
          <p className="mt-5 text-lg leading-8" style={{ color: 'var(--color-text-secondary)' }}>
            {post.description}
          </p>
        </header>

        <PostContents headings={post.headings} />

        {/* Outside Suspense, so usePostProgress has it from the first commit. */}
        <div ref={body}>
          <Suspense fallback={<p className="post-prose mx-auto mt-10 eyebrow" style={{ color: 'var(--color-text-secondary)' }}>Loading…</p>}>
            <div className="post-prose mx-auto mt-10">
              <Content components={mdxComponents} />
            </div>
          </Suspense>
        </div>
      </article>
    </div>
  )
}
