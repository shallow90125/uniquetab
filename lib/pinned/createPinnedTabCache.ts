import type { TabSnapshot } from '../tab/types'
import { toMatchKey } from '../url/toMatchKey'
import { collectPinnedTabs } from './collectPinnedTabs'
import type { FindByUrlOptions, PinnedTabCache, PinnedTabEntry } from './types'

function toEntry(tab: TabSnapshot): PinnedTabEntry | null {
  const { id, title, url, windowId } = tab
  if (id === undefined || windowId === undefined || url === undefined) {
    return null
  }
  return { id, title, url, windowId }
}

export function createPinnedTabCache(): PinnedTabCache {
  let cache = new Map<number, PinnedTabEntry>()
  let pendingOps: Array<(map: Map<number, PinnedTabEntry>) => void> | null = null
  let refreshChain: Promise<void> = Promise.resolve()

  const doRefresh = async (): Promise<void> => {
    pendingOps = []
    const result = await collectPinnedTabs()
    const buffered = pendingOps
    pendingOps = null

    if (result.isOk()) {
      cache = new Map(result.value.map((entry) => [entry.id, entry]))
    }

    for (const op of buffered) {
      op(cache)
    }
  }

  const refresh = (): Promise<void> => {
    refreshChain = refreshChain.then(doRefresh, doRefresh)
    return refreshChain
  }

  const ready = refresh()

  const runOrBuffer = (op: (map: Map<number, PinnedTabEntry>) => void): void => {
    if (pendingOps) {
      pendingOps.push(op)
      return
    }
    op(cache)
  }

  const applyUpsert = (tab: TabSnapshot): void => {
    runOrBuffer((map) => {
      if (tab.id !== undefined) {
        map.delete(tab.id)
      }
      const entry = tab.pinned ? toEntry(tab) : null
      if (entry !== null) {
        map.set(entry.id, entry)
      }
    })
  }

  return {
    applyTabCreated: (tab) => {
      applyUpsert(tab)
    },
    applyTabRemoved: (tabId) => {
      runOrBuffer((map) => {
        map.delete(tabId)
      })
    },
    applyTabUpdated: (_tabId, _changeInfo, tab) => {
      applyUpsert(tab)
    },
    findByUrl: (url, options: FindByUrlOptions) => {
      const key = toMatchKey(url, options.matchLevel)
      const candidates = [...cache.values()].filter(
        (entry) =>
          entry.id !== options.excludeTabId && toMatchKey(entry.url, options.matchLevel) === key
      )
      const preferred = candidates.find((entry) => entry.windowId === options.preferWindowId)
      return preferred ?? candidates[0] ?? null
    },
    refresh,
    whenReady: () => ready,
  }
}

if (import.meta.vitest) {
  const { describe, expect, it, vi } = import.meta.vitest
  const { fakeBrowser } = await import('wxt/testing/fake-browser')

  const makeTab = (overrides: Partial<TabSnapshot>): TabSnapshot => ({
    pinned: false,
    ...overrides,
  })

  const opts = (overrides: Partial<FindByUrlOptions>): FindByUrlOptions => ({
    excludeTabId: -1,
    matchLevel: 'query',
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

    it.each([
      ['origin', 'https://example.com/other?y=2#b', true],
      ['path', 'https://example.com/path?y=2#b', true],
      ['path', 'https://example.com/other', false],
      ['query', 'https://example.com/path?x=1#b', true],
      ['query', 'https://example.com/path?y=2', false],
      ['fragment', 'https://example.com/path?x=1#a', true],
      ['fragment', 'https://example.com/path?x=1#b', false],
    ] as const)(
      'at the %s level, finding %s returns a match: %s',
      async (matchLevel, url, found) => {
        const cache = createPinnedTabCache()
        await cache.whenReady()
        cache.applyTabCreated(
          makeTab({ id: 1, pinned: true, url: 'https://example.com/path?x=1#a', windowId: 10 })
        )
        expect(cache.findByUrl(url, opts({ matchLevel }))?.id ?? null).toBe(found ? 1 : null)
      }
    )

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
      const spy = vi.spyOn(fakeBrowser.tabs, 'query').mockImplementation(() => queryPromise)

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
