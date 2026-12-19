import { useEffect, useRef, useState } from 'react'

// Ported from crnet-aspm src/hooks/useCountUp.js.
// One whole number every STEP_MS, so 1, 2, 3 can be read; long jumps are capped at MAX_MS.
const STEP_MS = 70
const MAX_MS = 1500

export function countAt(from: number, target: number, elapsed: number) {
  const steps = Math.abs(target - from)
  const total = Math.min(steps * STEP_MS, MAX_MS)
  if (!steps || elapsed >= total) return target
  return from + Math.sign(target - from) * Math.floor((Math.max(0, elapsed) / total) * steps)
}

/** Counts from the last shown value (0 on first paint) to `target`. */
export function useCountUp(target: number) {
  const [value, setValue] = useState(0)
  const shown = useRef(0)
  useEffect(() => {
    const show = (next: number) => {
      shown.current = next
      setValue(next)
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      show(target)
      return
    }
    const from = Math.round(shown.current)
    const start = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const next = countAt(from, target, now - start)
      show(next)
      if (next !== target) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [target])
  return value
}
