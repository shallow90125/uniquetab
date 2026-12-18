import { storage } from 'wxt/utils/storage'

export const enabledItem = storage.defineItem<boolean>('sync:enabled', {
  fallback: true,
})

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('enabledItem', () => {
    it('returns the fallback true when unset', async () => {
      expect(await enabledItem.getValue()).toBe(true)
    })

    it('round-trips a value', async () => {
      await enabledItem.setValue(false)
      expect(await enabledItem.getValue()).toBe(false)
    })

    it('notifies changes via watch', async () => {
      let observed: boolean | null = null
      const unwatch = enabledItem.watch((value) => {
        observed = value
      })
      await enabledItem.setValue(false)
      expect(observed).toBe(false)
      unwatch()
    })
  })
}
