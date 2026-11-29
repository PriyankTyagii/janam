/**
 * App clock. Normally real time; in Demo mode it runs fast (1 hour = 10 seconds)
 * so a whole labour can be replayed on stage. The demo pauses the clock while the
 * app is speaking so the timeline stays deterministic.
 */
let virt: { realStart: number; virtStart: number; factor: number } | null = null
let frozenAt: number | null = null

export const clock = {
  now(): number {
    if (frozenAt !== null) return frozenAt
    if (!virt) return Date.now()
    return virt.virtStart + (Date.now() - virt.realStart) * virt.factor
  },
  startVirtual(virtStart: number, factor: number) {
    frozenAt = null
    virt = { realStart: Date.now(), virtStart, factor }
  },
  pause() {
    if (frozenAt === null) frozenAt = clock.now()
  },
  resume() {
    if (frozenAt === null || !virt) {
      frozenAt = null
      return
    }
    virt = { ...virt, realStart: Date.now(), virtStart: frozenAt }
    frozenAt = null
  },
  /** Demo only: set the virtual time exactly, so every replay says the same thing. */
  jumpTo(t: number) {
    if (!virt) return
    virt = { ...virt, realStart: Date.now(), virtStart: t }
    if (frozenAt !== null) frozenAt = t
  },
  stopVirtual() {
    virt = null
    frozenAt = null
  },
  get isVirtual() {
    return virt !== null
  },
}

export const DEMO_FACTOR = 360 // 1 hour = 10 s
