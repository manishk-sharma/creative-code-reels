import { BodhiMark } from './Icons.jsx'

export default function Fallback({ reason }) {
  return (
    <main className="fallback">
      <BodhiMark size={110} />
      <h1>The Tree of Enlightenment</h1>
      <p>A journey into stillness, nature, and consciousness.</p>
      <p className="fallback-reason">
        {reason} Try a current version of Chrome, Edge, Firefox or Safari with hardware acceleration
        turned on.
      </p>
      <button type="button" className="begin" onClick={() => window.location.reload()}>
        Try again
      </button>
    </main>
  )
}
