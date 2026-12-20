import { useEffect } from 'react'
import { useProgress } from '@react-three/drei'
import { ASSETS, REQUIRED, VIEWS } from '../lib/assets'
import { setAudio } from '../lib/audio'
import { QUALITY, useScene } from '../lib/store'

export function Loading() {
  const { active, progress } = useProgress()
  const found = useScene((s) => s.found),
    ready = useScene((s) => s.ready),
    patch = useScene((s) => s.patch)
  useEffect(() => {
    if (!found || active || ready) return
    const id = setTimeout(() => patch({ ready: true }), 800)
    return () => clearTimeout(id)
  }, [found, active, ready, patch])
  const pct = active ? Math.round(progress) : found ? 100 : 0
  return (
    <div className={`loading ${ready ? 'done' : ''}`} aria-hidden={ready}>
      <div className="ring" style={{ '--p': `${pct}%` }}>
        <span>ॐ</span>
      </div>
      <p lang="sa">ॐ नमो भगवते वासुदेवाय</p>
      <small>{pct}%</small>
    </div>
  )
}

export function Interface() {
  const s = useScene()
  const missing = s.found ? REQUIRED.filter((id) => !s.found[id] || s.failed.includes(id)) : []
  if (!s.ui)
    return (
      <button className="show" onClick={() => s.toggle('ui')}>
        Show interface
      </button>
    )
  return (
    <div className="ui">
      <header>
        <h1>Ananta Shayana</h1>
        <p lang="sa">ॐ नमो भगवते वासुदेवाय</p>
        <p>The Eternal Rest of Lord Vishnu in the Cosmic Ocean.</p>
      </header>
      {missing.length > 0 && (
        <div className="notice" role="alert">
          {missing.map((id) => (
            <p key={id}>
              Showing sculpted figures.{' '}
              {s.failed.includes(id)
                ? 'The realistic model could not be loaded:'
                : 'For a realistic model, add'}{' '}
              public{ASSETS[id].url}
            </p>
          ))}
        </div>
      )}
      <footer>
        <nav aria-label="Camera views">
          {Object.entries(VIEWS).map(([k, v]) => (
            <button key={k} aria-pressed={s.shot.name === k} onClick={() => s.go(k)}>
              {v.label}
            </button>
          ))}
        </nav>
        <nav aria-label="Scene controls">
          {s.shot.name === 'intro' ? (
            <button onClick={() => s.go('full')}>Skip cinematic</button>
          ) : (
            <button onClick={() => s.go('intro')}>Play cinematic</button>
          )}
          <button onClick={() => s.toggle('playing')}>{s.playing ? 'Pause' : 'Play'}</button>
          <button onClick={() => s.go('full')}>Reset camera</button>
          <button aria-pressed={s.autoRotate} onClick={() => s.toggle('autoRotate')}>
            Rotate
          </button>
          <button aria-pressed={s.effects} onClick={() => s.toggle('effects')}>
            Divine effects
          </button>
          <button aria-pressed={s.brahma} onClick={() => s.toggle('brahma')}>
            Lord Brahma
          </button>
          <button
            aria-pressed={s.audio}
            onClick={() => {
              setAudio(!s.audio)
              s.toggle('audio')
            }}
          >
            Sound
          </button>
          <button
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen?.()
            }
          >
            Fullscreen
          </button>
          <label>
            Quality{' '}
            <select value={s.quality} onChange={(e) => s.patch({ quality: e.target.value })}>
              {Object.entries(QUALITY).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
          <button onClick={() => s.toggle('ui')}>Hide interface</button>
        </nav>
      </footer>
    </div>
  )
}
