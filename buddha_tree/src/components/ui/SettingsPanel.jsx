import { selectTier, useStore } from '../../store/useStore.js'
import { TIERS } from '../../utils/performance.js'
import { Icon } from './Icons.jsx'

const VIEWS = [
  ['home', 'Wide'],
  ['buddha', 'Buddha'],
  ['roots', 'Roots'],
  ['canopy', 'Canopy'],
]

function Toggle({ label, value, onChange, disabled }) {
  return (
    <label className="row">
      <span>{label}</span>
      <input
        type="checkbox"
        role="switch"
        checked={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  )
}

export default function SettingsPanel() {
  const s = useStore()
  const tierName = useStore(selectTier)
  const open = s.settingsOpen && s.phase === 'experience'

  return (
    <aside
      id="settings"
      className={`settings glass ${open ? 'is-on' : ''}`}
      aria-label="Settings"
      inert={!open}
    >
      <header>
        <h2>Settings</h2>
        <button
          type="button"
          className="control"
          aria-label="Close settings"
          onClick={() => s.update({ settingsOpen: false })}
        >
          <Icon name="close" />
        </button>
      </header>
      <div className="views" role="group" aria-label="Camera view">
        {VIEWS.map(([id, label]) => (
          <button key={id} type="button" disabled={s.growing} onClick={() => s.shot(id)}>
            {label}
          </button>
        ))}
      </div>
      <label className="row">
        <span>Graphics</span>
        <select
          value={s.quality}
          onChange={(e) => s.update({ quality: e.target.value, dprScale: 1 })}
        >
          <option value="auto">Auto ({s.autoTier})</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
      </label>
      <label className="row">
        <span>Volume</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={s.volume}
          onChange={(e) => s.update({ volume: Number(e.target.value) })}
        />
      </label>
      <label className="row">
        <span>Particles</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={s.particles}
          onChange={(e) => s.update({ particles: Number(e.target.value) })}
        />
      </label>
      <Toggle label="Wind gusts" value={s.gusts} onChange={(gusts) => s.update({ gusts })} />
      <Toggle
        label="Pointer parallax"
        value={s.parallax}
        onChange={(parallax) => s.update({ parallax })}
      />
      <Toggle
        label="Depth of field"
        value={s.dof && TIERS[tierName].post}
        disabled={!TIERS[tierName].post}
        onChange={(dof) => s.update({ dof })}
      />
    </aside>
  )
}
