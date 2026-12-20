import { useStore } from '../../store/useStore.js'

export default function IntroOverlay() {
  const visible = useStore((s) => s.phase === 'intro')
  const begin = useStore((s) => s.begin)

  return (
    <section className={`intro ${visible ? 'is-on' : ''}`} inert={!visible}>
      <h1>The Tree of Enlightenment</h1>
      <p>A journey into stillness, nature, and consciousness.</p>
      <button type="button" className="begin" onClick={begin}>
        Begin Experience
      </button>
    </section>
  )
}
