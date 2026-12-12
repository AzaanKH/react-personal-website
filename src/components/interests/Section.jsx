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
  return `${prefix} ${new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
}
