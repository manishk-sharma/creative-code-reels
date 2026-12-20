import { useEffect, useState } from 'react'
import { MODE_LIST, useStore } from '../../store/useStore.js'
import { toggleFullscreen } from '../../hooks/useKeyboard.js'
import { Icon } from './Icons.jsx'

function Control({ icon, label, pressed, ...props }) {
  return (
    <button
      type="button"
      className="control"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      {...props}
    >
      <Icon name={icon} />
    </button>
  )
}

export default function ControlPanel() {
  const s = useStore()
  const [fullscreen, setFullscreen] = useState(false)

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  const visible = s.phase === 'experience'

  return (
    <>
      {visible && s.cinematic && !s.growing && (
        <button type="button" className="skip" onClick={() => s.shot('home')}>
          Skip
        </button>
      )}
      <nav
        className={`panel glass ${visible ? 'is-on' : ''} ${s.cinematic ? 'is-quiet' : ''}`}
        aria-label="Scene controls"
        inert={!visible}
      >
        <Control
          icon={s.paused ? 'play' : 'pause'}
          label={s.paused ? 'Play' : 'Pause'}
          onClick={() => s.update({ paused: !s.paused })}
        />
        <Control icon="growth" label="Replay growth" disabled={s.veil} onClick={s.replayGrowth} />
        <i className="rule" />
        <div className="modes" role="group" aria-label="Time of day">
          {MODE_LIST.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={s.mode === id}
              onClick={() => s.update({ mode: id })}
            >
              {label}
            </button>
          ))}
        </div>
        <i className="rule" />
        <label className="slider" title="Wind intensity">
          <Icon name="wind" />
          <input
            type="range"
            min="0"
            max="1.5"
            step="0.05"
            value={s.wind}
            aria-label="Wind intensity"
            onChange={(e) => s.update({ wind: Number(e.target.value) })}
          />
        </label>
        <i className="rule" />
        <Control
          icon="rotate"
          label="Auto rotate"
          pressed={s.autoRotate}
          onClick={() => s.update({ autoRotate: !s.autoRotate })}
        />
        <Control
          icon={s.sound ? 'soundOn' : 'soundOff'}
          label="Sound"
          pressed={s.sound}
          onClick={() => s.update({ sound: !s.sound })}
        />
        <Control icon="reset" label="Reset camera" onClick={() => s.shot('home')} />
        {document.fullscreenEnabled && (
          <Control
            icon="fullscreen"
            label="Fullscreen"
            pressed={fullscreen}
            onClick={toggleFullscreen}
          />
        )}
        <Control
          icon="settings"
          label="Settings"
          aria-expanded={s.settingsOpen}
          aria-controls="settings"
          onClick={() => s.update({ settingsOpen: !s.settingsOpen })}
        />
      </nav>
    </>
  )
}
