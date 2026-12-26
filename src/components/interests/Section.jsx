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

export function UpdatedAt({ timestamp, prefix = 'Updated' }) {
  if (!timestamp) return null
  const at = new Date(timestamp)
  // Saved data can be days old, and a bare time would read as today's.
  const today = at.toDateString() === new Date().toDateString()
  return `${prefix} ${today
    ? at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : at.toLocaleDateString([], { month: 'short', day: 'numeric' })}`
}
