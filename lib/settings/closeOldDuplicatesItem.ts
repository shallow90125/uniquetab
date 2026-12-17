import { storage } from 'wxt/utils/storage'

export const closeOldDuplicatesItem = storage.defineItem<boolean>('sync:closeOldDuplicates', {
  fallback: false,
})

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('closeOldDuplicatesItem', () => {
    it('未設定時は fallback の false を返す', async () => {
      expect(await closeOldDuplicatesItem.getValue()).toBe(false)
    })

    it('値を往復できる', async () => {
      await closeOldDuplicatesItem.setValue(true)
      expect(await closeOldDuplicatesItem.getValue()).toBe(true)
    })
  })
}
