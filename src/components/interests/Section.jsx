export default function Section({ id, title, children, aside }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-24 pt-10 md:pt-14">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h3 id={`${id}-heading`} className="text-xl font-semibold tracking-tight md:text-2xl">
          {title}
        </h3>
        {aside}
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
