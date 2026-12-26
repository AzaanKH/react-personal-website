import RouteLink from '../components/RouteLink'

// Facts and wording follow public/Azaan_Resume.pdf. Update both together.
const experience = [
  {
    role: 'Software Engineer Intern (Contract)',
    org: 'Microsoft',
    place: 'Redmond, WA',
    dates: 'Oct 2024 – Jan 2025',
    points: [
      'Built Azure services to keep two business systems in sync.',
      'Added monitoring and automated tests covering more than 90% of the main integration workflows.',
    ],
  },
  {
    role: 'Teaching Assistant',
    org: 'University of Washington',
    place: 'Seattle, WA',
    dates: 'Apr 2024 – Jun 2024',
    points: [
      'Taught browser engineering and web architecture to at least 24 students.',
      'Wrote course materials and graded at least 200 assignments.',
    ],
  },
]

const education = [
  { degree: 'Master of Computer Science', school: 'Arizona State University', dates: 'Expected 2027' },
  { degree: 'B.S. in Computer Science', school: 'University of Washington', dates: 'June 2024' },
]

const skills = [
  { label: 'Languages', items: 'Python, Java, C#, TypeScript, JavaScript, SQL, Go' },
  { label: 'Frameworks', items: 'React, Next.js, Flask, FastAPI, .NET, Node.js, Pydantic, asyncio, XGBoost' },
  { label: 'Cloud & infrastructure', items: 'Azure Functions, Service Bus, Application Insights, Docker, Vercel, Cloudflare, GitHub Actions' },
  { label: 'Databases', items: 'PostgreSQL, TimescaleDB, SQLite, Convex' },
  { label: 'AI & developer tools', items: 'Model Context Protocol, FastMCP, Claude Code, OpenAI Codex' },
]

function Block({ id, title, children }) {
  return (
    <section aria-labelledby={id} className="mt-10">
      <h2
        id={id}
        className="display-heading mb-5"
        style={{ fontSize: 'var(--text-section-title)', color: 'var(--color-text)' }}
      >
        {title}
      </h2>
      {children}
    </section>
  )
}

// One row: dates (or a label) in the left column, the entry on the right.
function Row({ aside, children }) {
  return (
    <li className="about-row grid gap-2 md:grid-cols-[10rem_1fr] md:gap-8">
      <p className="text-sm pt-1" style={{ color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>{aside}</p>
      <div>{children}</div>
    </li>
  )
}

export default function AboutPage({ onNavigate }) {
  return (
    <div className="page-shell about-page pb-16 pt-4 md:pt-8">
      <div className="about-intro">
        <h1 className="display-heading page-title" style={{ color: 'var(--color-text)' }}>
          About me
        </h1>
        <p className="mt-5 text-base leading-7 text-(--color-text-secondary)">
          I&apos;m a software engineer in Bellevue, WA. I build developer tools, intelligent systems, and web
          apps, most recently on Azure integrations at Microsoft, and I&apos;m working toward a Master of
          Computer Science at Arizona State University.
        </p>
        <div className="mt-6 inline-grid justify-self-start grid-flow-col auto-cols-fr gap-3">
          <RouteLink to="projects" onNavigate={onNavigate} className="page-action is-primary">View projects</RouteLink>
          <a href="/Azaan_Resume.pdf" target="_blank" rel="noopener noreferrer" className="page-action">View résumé</a>
        </div>
      </div>

      <div className="about-details">
        <Block id="about-experience" title="Experience">
          <ol className="space-y-7">
            {experience.map(({ role, org, place, dates, points }) => (
              <Row key={role} aside={dates}>
                <h3 className="text-lg font-semibold leading-snug" style={{ color: 'var(--color-text)' }}>{role}</h3>
                <p className="mt-1 text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                  {org} in {place}
                </p>
                <ul className="mt-3 list-disc space-y-1 pl-5">
                  {points.map((point) => (
                    <li key={point} className="text-sm leading-6" style={{ color: 'var(--color-text-secondary)' }}>
                      {point}
                    </li>
                  ))}
                </ul>
              </Row>
            ))}
          </ol>
        </Block>

        <div>
          <Block id="about-education" title="Education">
            <ol className="space-y-6">
              {education.map(({ degree, school, dates }) => (
                <Row key={degree} aside={dates}>
                  <h3 className="text-lg font-semibold leading-snug" style={{ color: 'var(--color-text)' }}>{degree}</h3>
                  <p className="mt-1 text-sm" style={{ color: 'var(--color-text-secondary)' }}>{school}</p>
                </Row>
              ))}
            </ol>
          </Block>

          <Block id="about-skills" title="Skills">
            <ul className="space-y-5">
              {skills.map(({ label, items }) => (
                <Row key={label} aside={label}>
                  <p className="text-sm leading-6" style={{ color: 'var(--color-text)' }}>{items}</p>
                </Row>
              ))}
            </ul>
          </Block>
        </div>
      </div>
    </div>
  )
}
