// `steady`: the section's width, not the aside's words, decides if the aside goes under the
// title, so words that change can't move what's below.
export default function Section({ id, title, children, aside, steady = false }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-24 pt-10 md:pt-14">
      <div className={`mb-5 ${steady ? '@container' : ''}`}>
        <div className={`flex gap-x-6 gap-y-2 ${steady ? 'flex-col @sm:flex-row @sm:items-center' : 'flex-wrap items-center'} justify-between`}>
          <h3 id={`${id}-heading`} className={`text-xl font-semibold tracking-tight md:text-2xl ${steady ? 'shrink-0' : ''}`}>
            {title}
          </h3>
          {aside}
        </div>
      </div>
      {children}
    </section>
  )
}

// `dated`: a time from another day shows as its date, because a bare time reads as today's.
export function UpdatedAt({ timestamp, prefix = 'Updated', dated = false }) {
  if (!timestamp) return null
  const at = new Date(timestamp)
  if (dated && at.toDateString() !== new Date().toDateString()) {
    return `${prefix} ${at.toLocaleDateString([], { month: 'short', day: 'numeric' })}`
  }
  return `${prefix} ${at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
}
