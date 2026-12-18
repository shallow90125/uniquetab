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

    it('有効時: 同一 URL のピン留めタブがあれば削除して統計+1', async () => {
      const pinned = await createPinned('https://example.com/')
      const removeSpy = mockRemove()
      const deps = makeDeps({})
      await deps.cache.whenReady()

      const newTabId = pinned.id + 1000
      await processTabUrl(deps, newTabId, 'https://example.com/', pinned.windowId)

      expect(removeSpy).toHaveBeenCalledWith(newTabId)
      expect(await mergedTabs()).toBe(1)
    })

    it('無効時: no-op（統計も増えない）', async () => {
      const pinned = await createPinned('https://example.com/')
      const removeSpy = mockRemove()
      const deps = makeDeps({ isEnabled: () => Promise.resolve(false) })
      await deps.cache.whenReady()

      await processTabUrl(deps, pinned.id + 1000, 'https://example.com/', pinned.windowId)

      expect(removeSpy).not.toHaveBeenCalled()
      expect(await mergedTabs()).toBe(0)
    })

    it('自タブは除外される（自分自身とは統合しない）', async () => {
      const pinned = await createPinned('https://example.com/')
      const removeSpy = mockRemove()
      const deps = makeDeps({})
      await deps.cache.whenReady()

      await processTabUrl(deps, pinned.id, 'https://example.com/', pinned.windowId)

      expect(removeSpy).not.toHaveBeenCalled()
      expect(await mergedTabs()).toBe(0)
    })

    it('内部 URL は検索前に除外され何もしない', async () => {
      const removeSpy = mockRemove()
      const deps = makeDeps({})
      const whenReadySpy = vi.spyOn(deps.cache, 'whenReady')

      await processTabUrl(deps, 1, 'chrome://newtab/', 10)

      expect(whenReadySpy).not.toHaveBeenCalled()
      expect(removeSpy).not.toHaveBeenCalled()
    })

    it('処理中のタブは二重処理しない', async () => {
      const pinned = await createPinned('https://example.com/')
      const removeSpy = mockRemove()
      const deps = makeDeps({})
      await deps.cache.whenReady()
      const newTabId = pinned.id + 1000
      deps.processingTabs.tryAcquire(newTabId)

      await processTabUrl(deps, newTabId, 'https://example.com/', pinned.windowId)

      expect(removeSpy).not.toHaveBeenCalled()
    })

    it('統合に失敗した場合は統計を増やさない', async () => {
      const pinned = await createPinned('https://example.com/')
      vi.spyOn(fakeBrowser.tabs, 'remove').mockRejectedValue(new Error('permission denied'))
      const deps = makeDeps({})
      await deps.cache.whenReady()

      await processTabUrl(deps, pinned.id + 1000, 'https://example.com/', pinned.windowId)

      expect(await mergedTabs()).toBe(0)
    })

    it('統計 lost update 防止: 2 件並行でも mergedTabs===2', async () => {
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

    describe('古い重複タブを閉じる機能', () => {
      const createTab = async (url: string): Promise<{ id: number; windowId: number }> => {
        const tab = await fakeBrowser.tabs.create({ url })
        return { id: tab.id ?? -1, windowId: tab.windowId ?? -1 }
      }

      it('オン: パスが同じ古いタブを閉じて統計を加算する', async () => {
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

      it('オフ: 古いタブを閉じない', async () => {
        await createTab('https://example.com/path?a=1')
        const newTab = await createTab('https://example.com/path?b=2')
        const removeSpy = mockRemove()
        const deps = makeDeps({})
        await deps.cache.whenReady()

        await processTabUrl(deps, newTab.id, 'https://example.com/path?b=2', newTab.windowId)

        expect(removeSpy).not.toHaveBeenCalled()
        expect(await mergedTabs()).toBe(0)
      })

      it('拡張機能が無効なら閉じない', async () => {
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

      it('ピン留めタブと一致した場合はピン留めへの統合を優先し古いタブは閉じない', async () => {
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
