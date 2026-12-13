import { useEffect, useEffectEvent } from 'react'

// Evita iniciar dos solicitudes en el montaje de desarrollo con StrictMode.
export function useInitialLoad(load) {
  const start = useEffectEvent(load)
  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) start()
    })
    return () => { active = false }
  }, [])
}
