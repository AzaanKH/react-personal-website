import { ArrowRight, ChevronRight } from 'lucide-react'
import RouteLink from '../RouteLink'
import { education, experience, summary } from '../../data/about'
import { formatPostDate, posts } from '../../lib/posts'

function About({ onNavigate }) {
  const rows = [
    ...experience.map(({ role, org, dates }) => ({ name: org, detail: role, dates })),
    ...education.map(({ degree, school, dates }) => ({ name: school, detail: degree, dates })),
  ]
  return (
    <section className="notebook-part" aria-label="About me">
      <p>{summary}</p>
      <ul className="notebook-facts">
        {rows.map(({ name, detail, dates }) => (
          <li key={detail}><span><strong>{name}</strong>{detail}</span><small>{dates}</small></li>
        ))}
      </ul>
      <div className="room-keys">
        <RouteLink to="about" onNavigate={onNavigate} className="clay-key room-key is-main">
          More about me <ArrowRight size={17} aria-hidden="true" />
        </RouteLink>
        <a href="/Azaan_Resume.pdf" target="_blank" rel="noopener noreferrer" className="clay-key room-key">View résumé</a>
      </div>
    </section>
  )
}

function Blog({ onNavigate }) {
  return (
    <section className="notebook-part" aria-label="Blog">
      <ul className="notebook-posts">
        {posts.map(post => (
          <li key={post.slug}>
            <RouteLink to="blog" slug={post.slug} onNavigate={onNavigate} onPointerEnter={post.load} onFocus={post.load}>
              <span><strong>{post.title}</strong><small>{formatPostDate(post.date)}, {post.readingMinutes} min read</small></span>
              <ChevronRight size={18} aria-hidden="true" />
            </RouteLink>
          </li>
        ))}
      </ul>
      <RouteLink to="blog" onNavigate={onNavigate} className="notebook-all">
        All posts <ArrowRight size={15} aria-hidden="true" />
      </RouteLink>
    </section>
  )
}

// A page of the notebook on the ottoman, in full.
export default function Notebook({ group, onNavigate }) {
  const Page = group === 'blog' ? Blog : About
  return <Page onNavigate={onNavigate} />
}
