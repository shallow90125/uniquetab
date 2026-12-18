import type { ResultAsync } from 'neverthrow'
import { ResultAsync as ResultAsyncImpl } from 'neverthrow'
import { browser } from 'wxt/browser'

import type { TabOpError } from '../tab/types'
import { normalizeUrl } from '../url/normalizeUrl'
import type { PinnedTabEntry } from './types'

export function collectPinnedTabs(): ResultAsync<PinnedTabEntry[], TabOpError> {
  return ResultAsyncImpl.fromPromise(
    browser.tabs.query({ pinned: true }),
    (): TabOpError => 'unknown'
  ).map((tabs) => {
    const entries: PinnedTabEntry[] = []
    for (const tab of tabs) {
      const { id, title, url, windowId } = tab
      if (id === undefined || windowId === undefined || url === undefined) {
        continue
      }
      entries.push({ id, normalizedUrl: normalizeUrl(url), title, url, windowId })
    }
    return entries
  })
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  const { fakeBrowser } = await import('wxt/testing')

  describe('collectPinnedTabs', () => {
    it('returns only pinned tabs with normalized URLs', async () => {
      await fakeBrowser.windows.create({ focused: true })
      await fakeBrowser.tabs.create({ pinned: true, url: 'http://www.example.com/' })
      await fakeBrowser.tabs.create({ pinned: false, url: 'https://other.com/' })

      const result = await collectPinnedTabs()
      expect(result.isOk()).toBe(true)
      const entries = result._unsafeUnwrap()
      expect(entries).toHaveLength(1)
      expect(entries[0]?.url).toBe('http://www.example.com/')
      expect(entries[0]?.normalizedUrl).toBe('https://example.com/')
    })

    it('excludes pinned tabs without a url', async () => {
      await fakeBrowser.windows.create({ focused: true })
      await fakeBrowser.tabs.create({ pinned: true })

      const result = await collectPinnedTabs()
      expect(result._unsafeUnwrap()).toHaveLength(0)
    })
  })
}
