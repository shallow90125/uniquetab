import { storage } from 'wxt/utils/storage'

import type { MatchLevel } from '../url/types'

export const closeOldDuplicatesMatchLevelItem = storage.defineItem<MatchLevel>(
  'sync:closeOldDuplicatesMatchLevel',
  {
    fallback: 'fragment',
  }
)

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('closeOldDuplicatesMatchLevelItem', () => {
    it('returns the fallback fragment when unset', async () => {
      expect(await closeOldDuplicatesMatchLevelItem.getValue()).toBe('fragment')
    })

    it('round-trips a value', async () => {
      await closeOldDuplicatesMatchLevelItem.setValue('origin')
      expect(await closeOldDuplicatesMatchLevelItem.getValue()).toBe('origin')
    })
  })
}
