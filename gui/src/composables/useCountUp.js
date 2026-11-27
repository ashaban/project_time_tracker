import { onUnmounted, ref, watch } from 'vue'

// Animates a number toward the latest value of `source` (a ref or getter)
// with an ease-out curve. Returns a ref holding the in-between value.
export function useCountUp (source, duration = 900) {
  const display = ref(0)
  let frame = null

  const reduced = typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  watch(source, (target) => {
    const to = Number(target) || 0
    cancelAnimationFrame(frame)
    if (reduced) {
      display.value = to
      return
    }
    const from = display.value
    const start = performance.now()
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      display.value = from + (to - from) * eased
      if (t < 1) {
        frame = requestAnimationFrame(step)
      }
    }
    frame = requestAnimationFrame(step)
  }, { immediate: true })

  onUnmounted(() => cancelAnimationFrame(frame))

  return display
}
