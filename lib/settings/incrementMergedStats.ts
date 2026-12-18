import { statisticsItem } from './statisticsItem'

export async function incrementMergedStats(now: Date): Promise<void> {
  const current = await statisticsItem.getValue()
  await statisticsItem.setValue({
    lastMergeTime: now.toISOString(),
    mergedTabs: current.mergedTabs + 1,
  })
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('incrementMergedStats', () => {
    it('sets mergedTabs to 1 and records lastMergeTime on the first merge', async () => {
      const now = new Date('2026-06-05T12:00:00.000Z')
      await incrementMergedStats(now)
      expect(await statisticsItem.getValue()).toEqual({
        lastMergeTime: '2026-06-05T12:00:00.000Z',
        mergedTabs: 1,
      })
    })

    it('adds to the existing value', async () => {
      await statisticsItem.setValue({ lastMergeTime: null, mergedTabs: 3 })
      await incrementMergedStats(new Date('2026-06-05T12:00:00.000Z'))
      expect((await statisticsItem.getValue()).mergedTabs).toBe(4)
    })
  })
}
