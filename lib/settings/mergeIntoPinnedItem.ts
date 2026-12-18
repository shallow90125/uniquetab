import { storage } from 'wxt/utils/storage'

export const mergeIntoPinnedItem = storage.defineItem<boolean>('sync:enabled', {
  fallback: true,
})

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('mergeIntoPinnedItem', () => {
    it('returns the fallback true when unset', async () => {
      expect(await mergeIntoPinnedItem.getValue()).toBe(true)
    })

    it('round-trips a value', async () => {
      await mergeIntoPinnedItem.setValue(false)
      expect(await mergeIntoPinnedItem.getValue()).toBe(false)
    })

    it('notifies changes via watch', async () => {
      let observed: boolean | null = null
      const unwatch = mergeIntoPinnedItem.watch((value) => {
        observed = value
      })
      await mergeIntoPinnedItem.setValue(false)
      expect(observed).toBe(false)
      unwatch()
    })
  })
}
