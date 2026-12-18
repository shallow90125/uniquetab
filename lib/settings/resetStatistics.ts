import { statisticsItem } from './statisticsItem'
import { DEFAULT_STATISTICS } from './types'

export async function resetStatistics(): Promise<void> {
  await statisticsItem.setValue(DEFAULT_STATISTICS)
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('resetStatistics', () => {
    it('restores statistics to the defaults', async () => {
      await statisticsItem.setValue({ lastMergeTime: '2026-06-05T12:00:00.000Z', mergedTabs: 7 })
      await resetStatistics()
      expect(await statisticsItem.getValue()).toEqual(DEFAULT_STATISTICS)
    })
  })
}
