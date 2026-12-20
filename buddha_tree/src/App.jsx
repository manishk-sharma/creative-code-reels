import { Component, Suspense, lazy, useMemo } from 'react'
import { useStore } from './store/useStore.js'
import { hasWebGL2 } from './utils/performance.js'
import { useKeyboard } from './hooks/useKeyboard.js'
import { useAmbientAudio } from './hooks/useAmbientAudio.js'
import LoadingScreen from './components/ui/LoadingScreen.jsx'
import IntroOverlay from './components/ui/IntroOverlay.jsx'
import ControlPanel from './components/ui/ControlPanel.jsx'
import SettingsPanel from './components/ui/SettingsPanel.jsx'
import Fallback from './components/ui/Fallback.jsx'
import { BodhiMark } from './components/ui/Icons.jsx'

const Experience = lazy(() => import('./components/scene/Experience.jsx'))

class SceneBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error(error)
    useStore.getState().update({ error: 'The 3D scene stopped unexpectedly.' })
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

export default function App() {
  const supported = useMemo(hasWebGL2, [])
  const error = useStore((s) => s.error)
  const veil = useStore((s) => s.veil)

  useKeyboard()
  useAmbientAudio()

  if (!supported || error) {
    return <Fallback reason={error ?? 'This browser or device does not support WebGL 2.'} />
  }

  return (
    <main className="app">
      <SceneBoundary>
        <Suspense fallback={null}>
          <Experience />
        </Suspense>
      </SceneBoundary>
      <div className={`veil ${veil ? 'is-on' : ''}`} aria-hidden="true" />
      <header className="brand">
        <BodhiMark />
        <span>THE BODHI TREE</span>
      </header>
      <IntroOverlay />
      <SettingsPanel />
      <ControlPanel />
      <LoadingScreen />
    </main>
  )
}
