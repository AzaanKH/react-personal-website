import { ArrowUpRight, Rss } from 'lucide-react'
import HoverPreview from '../components/HoverPreview'
import RouteLink from '../components/RouteLink'
import { formatPostDate, posts } from '../lib/posts'

// A post with a `preview` image in its frontmatter shows it under the cursor (HoverPreview).
const previewImages = posts.flatMap((post) => (post.preview ? [post.preview] : []))
const renderPreview = (slug) => {
  const src = posts.find((post) => post.slug === slug)?.preview
  return src ? <img src={src} alt="" width={280} height={175} className="object-cover object-top" /> : null
}

export default function BlogPage({ onNavigate }) {
  return (
    <div className="page-shell blog-page pt-4 md:pt-8 pb-12">
      <div className="mb-10 flex flex-col gap-4 border-b pb-8 md:mb-12 md:flex-row md:items-end md:justify-between" style={{ borderColor: 'var(--color-border)' }}>
        <h1 className="display-heading page-title" style={{ color: 'var(--color-text)' }}>
          Blog
        </h1>
        <div className="page-summary flex max-w-[360px] flex-col gap-3 md:items-end">
          <p className="page-description text-sm leading-6 md:text-right" style={{ color: 'var(--color-text-secondary)' }}>
            Notes on things I build, with demos you can poke at right in the post.
          </p>
          {/* Written by the build (vite.config.js); a plain link, since it isn't an app route. */}
          <a href="/rss.xml" className="eyebrow hover-accent inline-flex items-center gap-1.5" style={{ color: 'var(--color-text-secondary)' }}>
            <Rss size={12} aria-hidden="true" /> RSS feed
          </a>
        </div>
      </div>

      {posts.length === 0 ? (
        <p className="text-base" style={{ color: 'var(--color-text-secondary)' }}>
          No posts yet. Check back soon.
        </p>
      ) : (
        <HoverPreview as="ol" className="divide-y" style={{ borderColor: 'var(--color-border)' }} preload={previewImages} render={renderPreview}>
          {posts.map((post) => (
            <li key={post.slug} style={{ borderColor: 'var(--color-border)' }}>
              <RouteLink
                to="blog"
                slug={post.slug}
                onNavigate={onNavigate}
                // Start fetching the post's chunk on intent, so opening it rarely waits.
                onPointerEnter={post.load}
                onFocus={post.load}
                data-preview={post.preview ? post.slug : undefined}
                className="post-row group grid gap-2 py-7 md:grid-cols-[10rem_1fr_auto] md:items-baseline md:gap-8"
              >
                <time dateTime={post.date} className="eyebrow" style={{ color: 'var(--color-text-secondary)' }}>
                  {formatPostDate(post.date)}
                </time>
                <span>
                  <span className="display-heading block text-(length:--text-card-title) transition-colors group-hover:text-(--color-accent)" style={{ lineHeight: 1.05 }}>
                    {post.title}
                    {post.draft && (
                      <span className="eyebrow ml-3 align-middle" style={{ color: 'var(--color-accent)' }}>Draft</span>
                    )}
                  </span>
                  <span className="post-summary mt-3 block max-w-[65ch] text-(length:--text-body) leading-7" style={{ color: 'var(--color-text-secondary)' }}>
                    {post.description}
                  </span>
                </span>
                <span className="eyebrow flex items-center gap-1.5" style={{ color: 'var(--color-text-secondary)' }}>
                  {post.readingMinutes} min read
                  <ArrowUpRight size={14} aria-hidden="true" className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              </RouteLink>
            </li>
          ))}
        </HoverPreview>
      )}
    </div>
  )
}
