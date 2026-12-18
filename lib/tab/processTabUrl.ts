import type { SerialQueue } from '../async/createSerialQueue'
import type { PinnedTabCache } from '../pinned/types'
import { incrementMergedStats } from '../settings/incrementMergedStats'
import { isMergeableUrl } from '../url/isMergeableUrl'
import { closeOldDuplicateTabs } from './closeOldDuplicateTabs'
import type { ProcessingTabs } from './createProcessingTabs'
import { switchToPinnedTab } from './switchToPinnedTab'

export type ProcessTabUrlDeps = {
  cache: PinnedTabCache
  enqueueStats: SerialQueue
  isCloseOldDuplicatesEnabled: () => Promise<boolean>
  isEnabled: () => Promise<boolean>
  now: () => Date
  processingTabs: ProcessingTabs
}

export async function processTabUrl(
  deps: ProcessTabUrlDeps,
  tabId: number,
  url: string,
  windowId: number
): Promise<void> {
  if (!isMergeableUrl(url)) {
    return
  }
  if (!deps.processingTabs.tryAcquire(tabId)) {
    return
  }

  try {
    await deps.cache.whenReady()

    if (!(await deps.isEnabled())) {
      return
    }

    const pinned = deps.cache.findByUrl(url, { excludeTabId: tabId, preferWindowId: windowId })
    if (pinned === null) {
      if (!(await deps.isCloseOldDuplicatesEnabled())) {
        return
      }
      const closed = await closeOldDuplicateTabs(tabId, url)
      const count = closed.unwrapOr(0)
      for (let i = 0; i < count; i++) {
        await deps.enqueueStats(() => incrementMergedStats(deps.now()))
      }
      return
    }

    const result = await switchToPinnedTab(pinned.id, tabId)
    if (result.isOk()) {
      await deps.enqueueStats(() => incrementMergedStats(deps.now()))
    }
  } catch {
  } finally {
    deps.processingTabs.release(tabId)
  }
}

if (import.meta.vitest) {
  const { afterEach, beforeEach, describe, expect, it, vi } = import.meta.vitest
  const { fakeBrowser } = await import('wxt/testing')
  const { createPinnedTabCache } = await import('../pinned/createPinnedTabCache')
  const { createProcessingTabs } = await import('./createProcessingTabs')
  const { createSerialQueue } = await import('../async/createSerialQueue')
  const { statisticsItem } = await import('../settings/statisticsItem')

  const NOW = new Date('2026-06-05T12:00:00.000Z')

  const mockRemove = () => vi.spyOn(fakeBrowser.tabs, 'remove').mockResolvedValue(undefined)

  const createPinned = async (url: string): Promise<{ id: number; windowId: number }> => {
    const tab = await fakeBrowser.tabs.create({ pinned: true, url })
    return { id: tab.id ?? -1, windowId: tab.windowId ?? -1 }
  }

  const makeDeps = (overrides: Partial<ProcessTabUrlDeps>): ProcessTabUrlDeps => ({
    cache: createPinnedTabCache(),
    enqueueStats: createSerialQueue(),
    isCloseOldDuplicatesEnabled: () => Promise.resolve(false),
    isEnabled: () => Promise.resolve(true),
    now: () => NOW,
    processingTabs: createProcessingTabs(),
    ...overrides,
  })

  const mergedTabs = async (): Promise<number> => (await statisticsItem.getValue()).mergedTabs

  describe('processTabUrl', () => {
    beforeEach(async () => {
      await fakeBrowser.windows.create({ focused: true })
    })
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('enabled: removes the tab and increments statistics when a pinned tab has the same URL', async () => {
      const pinned = await createPinned('https://example.com/')
      const removeSpy = mockRemove()
      const deps = makeDeps({})
      await deps.cache.whenReady()

      const newTabId = pinned.id + 1000
      await processTabUrl(deps, newTabId, 'https://example.com/', pinned.windowId)

      expect(removeSpy).toHaveBeenCalledWith(newTabId)
      expect(await mergedTabs()).toBe(1)
    })

    it('disabled: no-op (statistics unchanged)', async () => {
      const pinned = await createPinned('https://example.com/')
      const removeSpy = mockRemove()
      const deps = makeDeps({ isEnabled: () => Promise.resolve(false) })
      await deps.cache.whenReady()

      await processTabUrl(deps, pinned.id + 1000, 'https://example.com/', pinned.windowId)

      expect(removeSpy).not.toHaveBeenCalled()
      expect(await mergedTabs()).toBe(0)
    })

    it('excludes the tab itself (never merges with itself)', async () => {
      const pinned = await createPinned('https://example.com/')
      const removeSpy = mockRemove()
      const deps = makeDeps({})
      await deps.cache.whenReady()

      await processTabUrl(deps, pinned.id, 'https://example.com/', pinned.windowId)

      expect(removeSpy).not.toHaveBeenCalled()
      expect(await mergedTabs()).toBe(0)
    })

    it('excludes an internal URL before lookup and does nothing', async () => {
      const removeSpy = mockRemove()
      const deps = makeDeps({})
      const whenReadySpy = vi.spyOn(deps.cache, 'whenReady')

      await processTabUrl(deps, 1, 'chrome://newtab/', 10)

      expect(whenReadySpy).not.toHaveBeenCalled()
      expect(removeSpy).not.toHaveBeenCalled()
    })

    it('does not process a tab already in progress', async () => {
      const pinned = await createPinned('https://example.com/')
      const removeSpy = mockRemove()
      const deps = makeDeps({})
      await deps.cache.whenReady()
      const newTabId = pinned.id + 1000
      deps.processingTabs.tryAcquire(newTabId)

      await processTabUrl(deps, newTabId, 'https://example.com/', pinned.windowId)

      expect(removeSpy).not.toHaveBeenCalled()
    })

    it('does not increment statistics when merging fails', async () => {
      const pinned = await createPinned('https://example.com/')
      vi.spyOn(fakeBrowser.tabs, 'remove').mockRejectedValue(new Error('permission denied'))
      const deps = makeDeps({})
      await deps.cache.whenReady()

      await processTabUrl(deps, pinned.id + 1000, 'https://example.com/', pinned.windowId)

      expect(await mergedTabs()).toBe(0)
    })

    it('prevents lost statistics updates: mergedTabs===2 for two concurrent merges', async () => {
      const a = await createPinned('https://a.com/')
      const b = await createPinned('https://b.com/')
      mockRemove()
      const deps = makeDeps({})
      await deps.cache.whenReady()

      await Promise.all([
        processTabUrl(deps, a.id + 1000, 'https://a.com/', a.windowId),
        processTabUrl(deps, b.id + 1000, 'https://b.com/', b.windowId),
      ])

      expect(await mergedTabs()).toBe(2)
    })

    describe('closing old duplicate tabs', () => {
      const createTab = async (url: string): Promise<{ id: number; windowId: number }> => {
        const tab = await fakeBrowser.tabs.create({ url })
        return { id: tab.id ?? -1, windowId: tab.windowId ?? -1 }
      }

      it('on: closes old tabs with the same path and increments statistics', async () => {
        const oldTab = await createTab('https://example.com/path?a=1')
        const newTab = await createTab('https://example.com/path?b=2')
        const removeSpy = mockRemove()
        const deps = makeDeps({ isCloseOldDuplicatesEnabled: () => Promise.resolve(true) })
        await deps.cache.whenReady()

        await processTabUrl(deps, newTab.id, 'https://example.com/path?b=2', newTab.windowId)

        expect(removeSpy).toHaveBeenCalledWith(oldTab.id)
        expect(removeSpy).not.toHaveBeenCalledWith(newTab.id)
        expect(await mergedTabs()).toBe(1)
      })

      it('off: does not close old tabs', async () => {
        await createTab('https://example.com/path?a=1')
        const newTab = await createTab('https://example.com/path?b=2')
        const removeSpy = mockRemove()
        const deps = makeDeps({})
        await deps.cache.whenReady()

        await processTabUrl(deps, newTab.id, 'https://example.com/path?b=2', newTab.windowId)

        expect(removeSpy).not.toHaveBeenCalled()
        expect(await mergedTabs()).toBe(0)
      })

      it('does not close when the extension is disabled', async () => {
        await createTab('https://example.com/path?a=1')
        const newTab = await createTab('https://example.com/path?b=2')
        const removeSpy = mockRemove()
        const deps = makeDeps({
          isCloseOldDuplicatesEnabled: () => Promise.resolve(true),
          isEnabled: () => Promise.resolve(false),
        })
        await deps.cache.whenReady()

        await processTabUrl(deps, newTab.id, 'https://example.com/path?b=2', newTab.windowId)

        expect(removeSpy).not.toHaveBeenCalled()
      })

      it('prefers merging into a matching pinned tab and does not close old tabs', async () => {
        const pinned = await createPinned('https://example.com/path')
        const oldTab = await createTab('https://example.com/path')
        const newTab = await createTab('https://example.com/path')
        const removeSpy = mockRemove()
        const deps = makeDeps({ isCloseOldDuplicatesEnabled: () => Promise.resolve(true) })
        await deps.cache.whenReady()

        await processTabUrl(deps, newTab.id, 'https://example.com/path', pinned.windowId)

        expect(removeSpy).toHaveBeenCalledWith(newTab.id)
        expect(removeSpy).not.toHaveBeenCalledWith(oldTab.id)
        expect(await mergedTabs()).toBe(1)
      })
    })
  })
}
