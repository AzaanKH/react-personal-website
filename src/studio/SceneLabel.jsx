// A label in the 3D room, the same on Home and in the Room: black, with a ringed coral dot,
// a coral name and a smaller second line. `small` is the one-line size the Room shows at
// rest. Styled in studio.css; each page places it and decides when it opens.
export default function SceneLabel({ name, detail, small }) {
  return (
    <span className="scene-label" data-small={small || undefined}>
      <i /><b>{name}{detail && <small>{detail}</small>}</b>
    </span>
  )
}
