import Kicker from '../Kicker'

// One part of a wall on /room (Fantasy football, Gaming, Movies…). `kicker` says plainly
// what it is (the heading is wordplay). The wall around it is the h2, so this is an h3.
export default function Section({ id, kicker, title, children, aside }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-24 pt-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <Kicker className="mb-4">{kicker}</Kicker>
          <h3
            id={`${id}-heading`}
            className="display-heading"
            style={{ fontSize: 'var(--text-card-title)', color: 'var(--color-text)' }}
          >
            {title}
          </h3>
        </div>
        {aside}
      </div>
      {children}
    </section>
  )
}

export function UpdatedAt({ timestamp, prefix = 'Updated' }) {
  if (!timestamp) return null
  return `${prefix} ${new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
}
