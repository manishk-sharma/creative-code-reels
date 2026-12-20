import { useStore } from '../../store/useStore.js'
import { BodhiMark } from './Icons.jsx'

export default function LoadingScreen() {
  const loading = useStore((s) => s.phase === 'loading')
  const progress = useStore((s) => s.progress)
  const status = useStore((s) => s.status)
  const percent = Math.round(progress * 100)

  return (
    <div className={`loading ${loading ? '' : 'is-done'}`} aria-hidden={!loading}>
      <BodhiMark size={54} />
      <p className="loading-title">Awakening the experience...</p>
      <div
        className="loading-track"
        role="progressbar"
        aria-label="Loading"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>
      <p className="loading-status">{status}</p>
    </div>
  )
}
