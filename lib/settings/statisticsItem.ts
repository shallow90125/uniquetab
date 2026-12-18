import { storage } from 'wxt/utils/storage'

import { DEFAULT_STATISTICS } from './types'
import type { Statistics } from './types'

export const statisticsItem = storage.defineItem<Statistics>('sync:statistics', {
  fallback: DEFAULT_STATISTICS,
})

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('statisticsItem', () => {
    it('returns DEFAULT_STATISTICS when unset', async () => {
      expect(await statisticsItem.getValue()).toEqual(DEFAULT_STATISTICS)
    })

    it('round-trips a value', async () => {
      const value: Statistics = { lastMergeTime: '2026-06-05T12:00:00.000Z', mergedTabs: 5 }
      await statisticsItem.setValue(value)
      expect(await statisticsItem.getValue()).toEqual(value)
    })
  })
}
