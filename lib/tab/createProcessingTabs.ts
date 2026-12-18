export type ProcessingTabs = {
  release: (tabId: number) => void
  tryAcquire: (tabId: number) => boolean
}

export function createProcessingTabs(): ProcessingTabs {
  const processing = new Set<number>()

  return {
    release: (tabId) => {
      processing.delete(tabId)
    },
    tryAcquire: (tabId) => {
      if (processing.has(tabId)) {
        return false
      }
      processing.add(tabId)
      return true
    },
  }
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('createProcessingTabs', () => {
    it('returns true on the first tryAcquire', () => {
      const p = createProcessingTabs()
      expect(p.tryAcquire(1)).toBe(true)
    })

    it('returns false when acquiring a tabId already in progress', () => {
      const p = createProcessingTabs()
      p.tryAcquire(1)
      expect(p.tryAcquire(1)).toBe(false)
    })

    it('can acquire again after release', () => {
      const p = createProcessingTabs()
      p.tryAcquire(1)
      p.release(1)
      expect(p.tryAcquire(1)).toBe(true)
    })

    it('acquires different tabIds independently', () => {
      const p = createProcessingTabs()
      p.tryAcquire(1)
      expect(p.tryAcquire(2)).toBe(true)
    })
  })
}
