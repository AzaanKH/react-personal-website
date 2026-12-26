import { ChevronRight, Rss } from 'lucide-react'
import HoverPreview from '../components/HoverPreview'
import RouteLink from '../components/RouteLink'
import { formatPostDate, posts } from '../lib/posts'

// A post with a `preview` image in its frontmatter shows it under the cursor (HoverPreview).
const previewImages = () => posts.flatMap((post) => (post.preview ? [{ src: post.preview }] : []))
const renderPreview = (slug) => {
  const src = posts.find((post) => post.slug === slug)?.preview
  return src ? <img src={src} alt="" width={280} height={175} className="object-cover object-top" /> : null
}

export default function BlogPage({ onNavigate }) {
  return (
    <div className="page-shell blog-page pt-4 md:pt-8 pb-12">
      <div className="mb-6 flex items-center justify-between gap-4 md:mb-10">
        <h1 className="display-heading page-title" style={{ color: 'var(--color-text)' }}>
          Blog
        </h1>
        {/* Written by the build (vite.config.js); a plain link, since it isn't an app route. */}
        <a href="/rss.xml" className="feed-link text-sm hover-accent inline-flex items-center gap-1.5" style={{ color: 'var(--color-text-secondary)' }}>
          <Rss size={12} aria-hidden="true" /> RSS feed
        </a>
      </div>

      {posts.length > 0 && (
        <HoverPreview as="ol" preload={previewImages} render={renderPreview}>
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
                className="post-row group grid grid-cols-[1fr_auto] items-center gap-3 py-6 md:grid-cols-[10rem_1fr_auto] md:gap-8"
              >
                <time dateTime={post.date} className="text-sm col-start-1 row-start-2 md:row-start-1" style={{ color: 'var(--color-text-secondary)' }}>
                  {formatPostDate(post.date)}
                </time>
                <span>
                  <span className="display-heading block text-(length:--text-card-title) transition-colors group-hover:text-(--color-accent)" style={{ lineHeight: 1.05 }}>
                    {post.title}
                    {post.draft && (
                      <span className="text-sm ml-3 align-middle" style={{ color: 'var(--color-accent)' }}>Draft</span>
                    )}
                  </span>
                </span>
                <span className="row-span-2 flex items-center gap-3 text-sm text-(--color-text-secondary) md:row-span-1">
                  <span className="hidden md:inline">{post.readingMinutes} min read</span>
                  <ChevronRight size={18} aria-hidden="true" />
                </span>
              </RouteLink>
            </li>
          ))}
        </HoverPreview>
      )}
    </div>
  )
}
