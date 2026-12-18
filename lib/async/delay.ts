export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

if (import.meta.vitest) {
  const { describe, expect, it, vi } = import.meta.vitest
  describe('delay', () => {
    it('resolves after the given time', async () => {
      vi.useFakeTimers()
      let resolved = false
      const promise = delay(100).then(() => {
        resolved = true
      })
      expect(resolved).toBe(false)
      await vi.advanceTimersByTimeAsync(100)
      await promise
      expect(resolved).toBe(true)
      vi.useRealTimers()
    })
  })
}
