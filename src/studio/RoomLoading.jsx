// The desk lamp shown while the room is built (.room-loading in studio.css).
export default function RoomLoading() {
  return (
    <span className="room-loading" role="status">
      <svg aria-hidden="true" width="72" height="56" viewBox="0 0 72 56" fill="none">
        <g className="lamp-light">
          <path d="M38 22 51 15 68 45H29Z" fill="#ffbf61" opacity=".22" />
          <ellipse cx="49" cy="45" rx="19" ry="3" fill="#ffbf61" opacity=".6" />
        </g>
        <path d="m17 45-8-20L32 9l7 5" stroke="currentColor" strokeWidth="3.5" strokeLinejoin="round" />
        <circle cx="9" cy="25" r="4" fill="currentColor" />
        <path d="M7 47a10 5 0 0 1 20 0Z" fill="currentColor" />
        <circle cx="45" cy="21" r="5" fill="#ffbf61" />
        <path d="M34 26q-4-12 4-16 9-4 17 6Z" fill="var(--color-accent)" />
      </svg>
      Loading room…
    </span>
  )
}
