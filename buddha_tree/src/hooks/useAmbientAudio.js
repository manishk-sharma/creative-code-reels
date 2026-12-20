import { useEffect, useRef } from 'react'
import { useStore } from '../store/useStore.js'

// The engine is downloaded and created only after the visitor turns sound on.
export function useAmbientAudio() {
  const sound = useStore((s) => s.sound)
  const volume = useStore((s) => s.volume)
  const engine = useRef(null)

  useEffect(() => {
    if (!sound) {
      engine.current?.stop()
      return undefined
    }
    let alive = true
    import('../utils/audioEngine.js')
      .then(({ AmbientAudio }) => {
        if (!alive) return
        engine.current ??= new AmbientAudio()
        engine.current.start(useStore.getState().volume)
      })
      .catch((error) => {
        console.warn('Audio is unavailable.', error)
        useStore.getState().update({ sound: false })
      })
    return () => {
      alive = false
    }
  }, [sound])

  useEffect(() => {
    if (useStore.getState().sound) engine.current?.setVolume(volume)
  }, [volume])
}
