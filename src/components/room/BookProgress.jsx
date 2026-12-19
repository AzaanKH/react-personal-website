// The percentage is readable without the decorative track, including at 0%.
export default function BookProgress({ value }) {
  if (!Number.isFinite(value)) return null
  return (
    <span className="book-progress">
      <span aria-hidden="true"><span style={{ width: `${value}%` }} /></span>
      <span>{value}% through</span>
    </span>
  )
}
