import { createSerialQueue } from '@/lib/async/createSerialQueue'
import { registerTabListeners } from '@/lib/background/registerTabListeners'
import { createPinnedTabCache } from '@/lib/pinned/createPinnedTabCache'
import { closeOldDuplicatesItem } from '@/lib/settings/closeOldDuplicatesItem'
import { closeOldDuplicatesMatchLevelItem } from '@/lib/settings/closeOldDuplicatesMatchLevelItem'
import { mergeIntoPinnedItem } from '@/lib/settings/mergeIntoPinnedItem'
import { pinnedMatchLevelItem } from '@/lib/settings/pinnedMatchLevelItem'
import { createProcessingTabs } from '@/lib/tab/createProcessingTabs'

export default defineBackground(() => {
  const cache = createPinnedTabCache()
  const processingTabs = createProcessingTabs()
  const enqueueStats = createSerialQueue()

  registerTabListeners(
    {
      onCreated: browser.tabs.onCreated,
      onInstalled: browser.runtime.onInstalled,
      onRemoved: browser.tabs.onRemoved,
      onUpdated: browser.tabs.onUpdated,
    },
    {
      cache,
      closeOldDuplicatesMatchLevel: () => closeOldDuplicatesMatchLevelItem.getValue(),
      enqueueStats,
      isCloseOldDuplicatesEnabled: () => closeOldDuplicatesItem.getValue(),
      isMergeIntoPinnedEnabled: () => mergeIntoPinnedItem.getValue(),
      now: () => new Date(),
      pinnedMatchLevel: () => pinnedMatchLevelItem.getValue(),
      processingTabs,
    }
  )
})
