import type { ProcessTabUrlDeps } from '../tab/processTabUrl'
import { processTabUrl } from '../tab/processTabUrl'
import { shouldProcessOnCreate } from '../tab/shouldProcessOnCreate'
import { shouldProcessOnUpdate } from '../tab/shouldProcessOnUpdate'
import type { TabChangeInfo, TabSnapshot } from '../tab/types'

export type TabEventTarget = {
  onCreated: { addListener: (callback: (tab: TabSnapshot) => void) => void }
  onInstalled: { addListener: (callback: () => void) => void }
  onRemoved: { addListener: (callback: (tabId: number) => void) => void }
  onUpdated: {
    addListener: (
      callback: (tabId: number, changeInfo: TabChangeInfo, tab: TabSnapshot) => void
    ) => void
  }
}

export function registerTabListeners(target: TabEventTarget, deps: ProcessTabUrlDeps): void {
  target.onCreated.addListener((tab) => {
    deps.cache.applyTabCreated(tab)
    const { id, url, windowId } = tab
    if (shouldProcessOnCreate(tab) && id !== undefined && url && windowId !== undefined) {
      void processTabUrl(deps, id, url, windowId)
    }
  })

  target.onUpdated.addListener((tabId, changeInfo, tab) => {
    deps.cache.applyTabUpdated(tabId, changeInfo, tab)
    const decision = shouldProcessOnUpdate(changeInfo, tab)
    if (decision.process && decision.url && tab.windowId !== undefined) {
      void processTabUrl(deps, tabId, decision.url, tab.windowId)
    }
  })

  target.onRemoved.addListener((tabId) => {
    deps.cache.applyTabRemoved(tabId)
  })

  target.onInstalled.addListener(() => {
    void deps.cache.refresh()
  })
}

if (import.meta.vitest) {
  const { afterEach, beforeEach, describe, expect, it, vi } = import.meta.vitest
  const { fakeBrowser } = await import('wxt/testing')
  const { createPinnedTabCache } = await import('../pinned/createPinnedTabCache')
  const { createProcessingTabs } = await import('../tab/createProcessingTabs')
  const { createSerialQueue } = await import('../async/createSerialQueue')
  const { statisticsItem } = await import('../settings/statisticsItem')

  const NOW = new Date('2026-06-05T12:00:00.000Z')

  type Listeners = {
    created: Array<(tab: TabSnapshot) => void>
    installed: Array<() => void>
    removed: Array<(tabId: number) => void>
    updated: Array<(tabId: number, changeInfo: TabChangeInfo, tab: TabSnapshot) => void>
  }

  const setupTarget = (): { listeners: Listeners; target: TabEventTarget } => {
    const listeners: Listeners = { created: [], installed: [], removed: [], updated: [] }
    const target: TabEventTarget = {
      onCreated: { addListener: (callback) => listeners.created.push(callback) },
      onInstalled: { addListener: (callback) => listeners.installed.push(callback) },
      onRemoved: { addListener: (callback) => listeners.removed.push(callback) },
      onUpdated: { addListener: (callback) => listeners.updated.push(callback) },
    }
    return { listeners, target }
  }

  const makeDeps = (overrides: Partial<ProcessTabUrlDeps>): ProcessTabUrlDeps => ({
    cache: createPinnedTabCache(),
    closeOldDuplicatesMatchLevel: () => Promise.resolve('fragment'),
    enqueueStats: createSerialQueue(),
    isCloseOldDuplicatesEnabled: () => Promise.resolve(false),
    isMergeIntoPinnedEnabled: () => Promise.resolve(true),
    now: () => NOW,
    pinnedMatchLevel: () => Promise.resolve('query'),
    processingTabs: createProcessingTabs(),
    ...overrides,
  })

  const createPinned = async (url: string): Promise<{ id: number; windowId: number }> => {
    const tab = await fakeBrowser.tabs.create({ pinned: true, url })
    return { id: tab.id ?? -1, windowId: tab.windowId ?? -1 }
  }

  const flush = () => new Promise((resolve) => setTimeout(resolve, 200))

  const mergedTabs = async (): Promise<number> => (await statisticsItem.getValue()).mergedTabs

  describe('registerTabListeners', () => {
    beforeEach(async () => {
      await fakeBrowser.windows.create({ focused: true })
    })
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('onCreated: merges a duplicate tab with a settled URL', async () => {
      const pinned = await createPinned('https://example.com/')
      const removeSpy = vi.spyOn(fakeBrowser.tabs, 'remove').mockResolvedValue(undefined)
      const deps = makeDeps({})
      const { listeners, target } = setupTarget()
      registerTabListeners(target, deps)
      await deps.cache.whenReady()

      const newTabId = pinned.id + 1000
      listeners.created[0]?.({
        id: newTabId,
        pinned: false,
        url: 'https://example.com/',
        windowId: pinned.windowId,
      })
      await flush()

      expect(removeSpy).toHaveBeenCalledWith(newTabId)
      expect(await mergedTabs()).toBe(1)
    })

    it('merges after onCreated with an unsettled URL followed by onUpdated with a settled one', async () => {
      const pinned = await createPinned('https://example.com/')
      const removeSpy = vi.spyOn(fakeBrowser.tabs, 'remove').mockResolvedValue(undefined)
      const deps = makeDeps({})
      const { listeners, target } = setupTarget()
      registerTabListeners(target, deps)
      await deps.cache.whenReady()

      const newTabId = pinned.id + 1000
      listeners.created[0]?.({
        id: newTabId,
        pinned: false,
        url: undefined,
        windowId: pinned.windowId,
      })
      await flush()
      expect(removeSpy).not.toHaveBeenCalled()

      listeners.updated[0]?.(
        newTabId,
        { url: 'https://example.com/' },
        { id: newTabId, pinned: false, url: 'https://example.com/', windowId: pinned.windowId }
      )
      await flush()
      expect(removeSpy).toHaveBeenCalledWith(newTabId)
    })

    it('onRemoved: removes the tab from the cache', async () => {
      const deps = makeDeps({})
      const applyRemovedSpy = vi.spyOn(deps.cache, 'applyTabRemoved')
      const { listeners, target } = setupTarget()
      registerTabListeners(target, deps)

      listeners.removed[0]?.(42)

      expect(applyRemovedSpy).toHaveBeenCalledWith(42)
    })

    it('onInstalled: refreshes the cache', async () => {
      const deps = makeDeps({})
      const refreshSpy = vi.spyOn(deps.cache, 'refresh')
      const { listeners, target } = setupTarget()
      registerTabListeners(target, deps)

      listeners.installed[0]?.()

      expect(refreshSpy).toHaveBeenCalled()
    })

    it('does not merge when merging into pinned tabs is turned off', async () => {
      const pinned = await createPinned('https://example.com/')
      const removeSpy = vi.spyOn(fakeBrowser.tabs, 'remove').mockResolvedValue(undefined)
      const deps = makeDeps({ isMergeIntoPinnedEnabled: () => Promise.resolve(false) })
      const { listeners, target } = setupTarget()
      registerTabListeners(target, deps)
      await deps.cache.whenReady()

      listeners.created[0]?.({
        id: pinned.id + 1000,
        pinned: false,
        url: 'https://example.com/',
        windowId: pinned.windowId,
      })
      await flush()

      expect(removeSpy).not.toHaveBeenCalled()
      expect(await mergedTabs()).toBe(0)
    })

    it('onUpdated: closes an old tab when an existing tab navigates to the same path', async () => {
      const oldTab = await fakeBrowser.tabs.create({ url: 'https://example.com/path?a=1' })
      const movingTab = await fakeBrowser.tabs.create({ url: 'https://example.com/other' })
      const movingTabId = movingTab.id ?? -1
      const removeSpy = vi.spyOn(fakeBrowser.tabs, 'remove').mockResolvedValue(undefined)
      const deps = makeDeps({
        closeOldDuplicatesMatchLevel: () => Promise.resolve('path'),
        isCloseOldDuplicatesEnabled: () => Promise.resolve(true),
      })
      const { listeners, target } = setupTarget()
      registerTabListeners(target, deps)
      await deps.cache.whenReady()

      listeners.updated[0]?.(
        movingTabId,
        { url: 'https://example.com/path#section' },
        {
          id: movingTabId,
          pinned: false,
          url: 'https://example.com/path#section',
          windowId: movingTab.windowId,
        }
      )
      await flush()

      expect(removeSpy).toHaveBeenCalledWith(oldTab.id)
      expect(removeSpy).not.toHaveBeenCalledWith(movingTabId)
    })
  })
}
