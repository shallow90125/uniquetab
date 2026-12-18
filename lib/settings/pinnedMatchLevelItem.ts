import { storage } from 'wxt/utils/storage'

import type { MatchLevel } from '../url/types'

export const pinnedMatchLevelItem = storage.defineItem<MatchLevel>('sync:pinnedMatchLevel', {
  fallback: 'query',
})

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('pinnedMatchLevelItem', () => {
    it('returns the fallback query when unset', async () => {
      expect(await pinnedMatchLevelItem.getValue()).toBe('query')
    })

    it('round-trips a value', async () => {
      await pinnedMatchLevelItem.setValue('path')
      expect(await pinnedMatchLevelItem.getValue()).toBe('path')
    })
  })
}
