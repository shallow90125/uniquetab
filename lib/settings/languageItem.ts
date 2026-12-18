import { storage } from 'wxt/utils/storage'

import type { Language } from '../i18n/types'

export const languageItem = storage.defineItem<Language>('sync:language', {
  fallback: 'auto',
})

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('languageItem', () => {
    it('returns the fallback auto when unset', async () => {
      expect(await languageItem.getValue()).toBe('auto')
    })

    it('round-trips a value', async () => {
      await languageItem.setValue('ja')
      expect(await languageItem.getValue()).toBe('ja')
    })
  })
}
