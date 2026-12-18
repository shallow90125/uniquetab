import { storage } from 'wxt/utils/storage'

export const closeOldDuplicatesItem = storage.defineItem<boolean>('sync:closeOldDuplicates', {
  fallback: false,
})

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('closeOldDuplicatesItem', () => {
    it('returns the fallback false when unset', async () => {
      expect(await closeOldDuplicatesItem.getValue()).toBe(false)
    })

    it('round-trips a value', async () => {
      await closeOldDuplicatesItem.setValue(true)
      expect(await closeOldDuplicatesItem.getValue()).toBe(true)
    })
  })
}
