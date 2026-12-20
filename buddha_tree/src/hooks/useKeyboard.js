import { useEffect } from 'react'
import { useStore } from '../store/useStore.js'

export function toggleFullscreen() {
  const request = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen?.()
  request?.catch(() => {})
}

export function useKeyboard() {
  useEffect(() => {
    const onKey = (event) => {
      const s = useStore.getState()
      const tag = event.target?.tagName
      if (
        s.phase !== 'experience' ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      )
        return
      if (tag === 'INPUT' || tag === 'SELECT') return
      if (event.code === 'Space') {
        if (tag === 'BUTTON') return
        event.preventDefault()
        s.update({ paused: !s.paused })
      } else if (event.key === 'r') s.shot('home')
      else if (event.key === 'm') s.update({ sound: !s.sound })
      else if (event.key === 'f') toggleFullscreen()
      else if (event.key === 'Escape') s.update({ settingsOpen: false })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
