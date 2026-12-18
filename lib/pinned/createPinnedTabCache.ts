import type { TabSnapshot } from '../tab/types'
import { normalizeUrl } from '../url/normalizeUrl'
import { collectPinnedTabs } from './collectPinnedTabs'
import type { FindByUrlOptions, PinnedTabCache, PinnedTabEntry } from './types'

function removeTabFromMap(map: Map<string, PinnedTabEntry[]>, tabId: number): void {
  for (const [key, entries] of map) {
    const filtered = entries.filter((entry) => entry.id !== tabId)
    if (filtered.length === 0) {
      map.delete(key)
    } else if (filtered.length !== entries.length) {
      map.set(key, filtered)
    }
  }
}

function addEntryToMap(map: Map<string, PinnedTabEntry[]>, entry: PinnedTabEntry): void {
  const list = map.get(entry.normalizedUrl) ?? []
  list.push(entry)
  map.set(entry.normalizedUrl, list)
}

function toEntry(tab: TabSnapshot): PinnedTabEntry | null {
  const { id, title, url, windowId } = tab
  if (id === undefined || windowId === undefined || url === undefined) {
    return null
  }
  return { id, normalizedUrl: normalizeUrl(url), title, url, windowId }
}

export function createPinnedTabCache(): PinnedTabCache {
  let cache = new Map<string, PinnedTabEntry[]>()
  let pendingOps: Array<(map: Map<string, PinnedTabEntry[]>) => void> | null = null
  let refreshChain: Promise<void> = Promise.resolve()

  const doRefresh = async (): Promise<void> => {
    pendingOps = []
    const result = await collectPinnedTabs()
    const buffered = pendingOps
    pendingOps = null

    if (result.isErr()) {
      for (const op of buffered) {
        op(cache)
      }
      return
    }

    const next = new Map<string, PinnedTabEntry[]>()
    for (const entry of result.value) {
      addEntryToMap(next, entry)
    }
    cache = next

    for (const op of buffered) {
      op(cache)
    }
  }

  const refresh = (): Promise<void> => {
    refreshChain = refreshChain.then(doRefresh, doRefresh)
    return refreshChain
  }

  const ready = refresh()

  const runOrBuffer = (op: (map: Map<string, PinnedTabEntry[]>) => void): void => {
    if (pendingOps) {
      pendingOps.push(op)
      return
    }
    op(cache)
  }

  const applyUpsert = (tab: TabSnapshot): void => {
    runOrBuffer((map) => {
      if (tab.id !== undefined) {
        removeTabFromMap(map, tab.id)
      }
      if (tab.pinned) {
        const entry = toEntry(tab)
        if (entry !== null) {
          addEntryToMap(map, entry)
        }
      }
    })
  }

  return {
    applyTabCreated: (tab) => {
      applyUpsert(tab)
    },
    applyTabRemoved: (tabId) => {
      runOrBuffer((map) => {
        removeTabFromMap(map, tabId)
      })
    },
    applyTabUpdated: (_tabId, _changeInfo, tab) => {
      applyUpsert(tab)
    },
    findByUrl: (url, options: FindByUrlOptions) => {
      const entries = cache.get(normalizeUrl(url))
      if (entries === undefined || entries.length === 0) {
        return null
      }
      const candidates = entries.filter((entry) => entry.id !== options.excludeTabId)
      if (candidates.length === 0) {
        return null
      }
      const preferred = candidates.find((entry) => entry.windowId === options.preferWindowId)
      return preferred ?? candidates[0] ?? null
    },
    refresh,
    whenReady: () => ready,
  }
}

if (import.meta.vitest) {
  const { describe, expect, it, vi } = import.meta.vitest
  const { fakeBrowser } = await import('wxt/testing')

  const makeTab = (overrides: Partial<TabSnapshot>): TabSnapshot => ({
    pinned: false,
    ...overrides,
  })

  const opts = (overrides: Partial<FindByUrlOptions>): FindByUrlOptions => ({
    excludeTabId: -1,
    preferWindowId: -1,
    ...overrides,
  })

  describe('createPinnedTabCache', () => {
    it('whenReady never rejects', async () => {
      const cache = createPinnedTabCache()
      await expect(cache.whenReady()).resolves.toBeUndefined()
    })

    it('loads existing pinned tabs on refresh', async () => {
      await fakeBrowser.tabs.create({ pinned: true, url: 'https://example.com/' })
      const cache = createPinnedTabCache()
      await cache.whenReady()
      const found = cache.findByUrl('https://example.com/', opts({}))
      expect(found?.url).toBe('https://example.com/')
    })

    it('adds with applyTabCreated and matches normalized URLs with findByUrl', async () => {
      const cache = createPinnedTabCache()
      await cache.whenReady()
      cache.applyTabCreated(
        makeTab({ id: 1, pinned: true, url: 'http://www.example.com/', windowId: 10 })
      )
      const found = cache.findByUrl('https://example.com', opts({}))
      expect(found?.id).toBe(1)
    })

    it('excludes the tab itself with excludeTabId', async () => {
      const cache = createPinnedTabCache()
      await cache.whenReady()
      cache.applyTabCreated(
        makeTab({ id: 1, pinned: true, url: 'https://example.com/', windowId: 10 })
      )
      expect(cache.findByUrl('https://example.com/', opts({ excludeTabId: 1 }))).toBeNull()
    })

    it('prefers the entry matching preferWindowId', async () => {
      const cache = createPinnedTabCache()
      await cache.whenReady()
      cache.applyTabCreated(
        makeTab({ id: 1, pinned: true, url: 'https://example.com/', windowId: 10 })
      )
      cache.applyTabCreated(
        makeTab({ id: 2, pinned: true, url: 'https://example.com/', windowId: 20 })
      )
      expect(cache.findByUrl('https://example.com/', opts({ preferWindowId: 20 }))?.id).toBe(2)
    })

    it('same URL in multiple windows: removing one keeps the other', async () => {
      const cache = createPinnedTabCache()
      await cache.whenReady()
      cache.applyTabCreated(
        makeTab({ id: 1, pinned: true, url: 'https://example.com/', windowId: 10 })
      )
      cache.applyTabCreated(
        makeTab({ id: 2, pinned: true, url: 'https://example.com/', windowId: 20 })
      )
      cache.applyTabRemoved(1)
      expect(cache.findByUrl('https://example.com/', opts({}))?.id).toBe(2)
    })

    it('removes the old URL entry when applyTabUpdated navigates elsewhere', async () => {
      const cache = createPinnedTabCache()
      await cache.whenReady()
      cache.applyTabCreated(makeTab({ id: 1, pinned: true, url: 'https://old.com/', windowId: 10 }))
      cache.applyTabUpdated(
        1,
        { url: 'https://new.com/' },
        makeTab({ id: 1, pinned: true, url: 'https://new.com/', windowId: 10 })
      )
      expect(cache.findByUrl('https://old.com/', opts({}))).toBeNull()
      expect(cache.findByUrl('https://new.com/', opts({}))?.id).toBe(1)
    })

    it('removes the entry from the cache when applyTabUpdated unpins', async () => {
      const cache = createPinnedTabCache()
      await cache.whenReady()
      cache.applyTabCreated(
        makeTab({ id: 1, pinned: true, url: 'https://example.com/', windowId: 10 })
      )
      cache.applyTabUpdated(
        1,
        { pinned: false },
        makeTab({ id: 1, pinned: false, url: 'https://example.com/', windowId: 10 })
      )
      expect(cache.findByUrl('https://example.com/', opts({}))).toBeNull()
    })

    it('keeps the existing snapshot when refresh fails', async () => {
      await fakeBrowser.tabs.create({ pinned: true, url: 'https://example.com/' })
      const cache = createPinnedTabCache()
      await cache.whenReady()

      const spy = vi.spyOn(fakeBrowser.tabs, 'query').mockRejectedValueOnce(new Error('boom'))
      await cache.refresh()
      spy.mockRestore()

      expect(cache.findByUrl('https://example.com/', opts({}))?.url).toBe('https://example.com/')
    })

    it('reapplies changes received during refresh after the swap', async () => {
      let resolveQuery!: (tabs: never[]) => void
      const queryPromise = new Promise<never[]>((resolve) => {
        resolveQuery = resolve
      })
      const spy = vi.spyOn(fakeBrowser.tabs, 'query').mockReturnValue(queryPromise)

      const cache = createPinnedTabCache()
      await new Promise((resolve) => setTimeout(resolve, 0))
      cache.applyTabCreated(
        makeTab({ id: 99, pinned: true, url: 'https://buffered.com/', windowId: 10 })
      )
      resolveQuery([])
      await cache.whenReady()
      spy.mockRestore()

      expect(cache.findByUrl('https://buffered.com/', opts({}))?.id).toBe(99)
    })
  })
}
