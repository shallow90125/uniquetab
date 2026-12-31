import type { ResultAsync } from 'neverthrow'
import { ResultAsync as ResultAsyncImpl } from 'neverthrow'
import { browser } from 'wxt/browser'

import { toMatchKey } from '../url/toMatchKey'
import type { MatchLevel } from '../url/types'
import { removeTab } from './removeTab'
import type { TabOpError } from './types'

export function closeOldDuplicateTabs(
  tabId: number,
  url: string,
  level: MatchLevel
): ResultAsync<number, TabOpError> {
  const key = toMatchKey(url, level)
  return ResultAsyncImpl.fromPromise(
    browser.tabs.query({ pinned: false }),
    (): TabOpError => 'unknown'
  )
    .andThen((tabs) => {
      const targetIds = tabs.flatMap(({ id, url: tabUrl }) =>
        id !== undefined &&
        id !== tabId &&
        tabUrl !== undefined &&
        toMatchKey(tabUrl, level) === key
          ? [id]
          : []
      )
      return ResultAsyncImpl.fromSafePromise(Promise.all(targetIds.map((id) => removeTab(id))))
    })
    .map((results) => results.filter((result) => result.isOk()).length)
}

if (import.meta.vitest) {
  const { afterEach, beforeEach, describe, expect, it, vi } = import.meta.vitest
  const { fakeBrowser } = await import('wxt/testing/fake-browser')

  const mockRemove = () => vi.spyOn(fakeBrowser.tabs, 'remove').mockResolvedValue(undefined)

  const createTab = async (url: string, pinned: boolean): Promise<number> => {
    const tab = await fakeBrowser.tabs.create({ pinned, url })
    return tab.id ?? -1
  }

  describe('closeOldDuplicateTabs', () => {
    beforeEach(async () => {
      await fakeBrowser.windows.create({ focused: true })
    })
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it.each([
      ['origin', 'https://example.com/other', true],
      ['path', 'https://example.com/path?b=2', true],
      ['query', 'https://example.com/path?a=1#y', true],
      ['query', 'https://example.com/path?b=2', false],
      ['fragment', 'https://example.com/path?a=1#x', true],
      ['fragment', 'https://example.com/path?a=1#y', false],
    ] as const)(
      'at the %s level, opening %s closes the old tab: %s',
      async (level, url, closes) => {
        const oldTabId = await createTab('https://example.com/path?a=1#x', false)
        const newTabId = await createTab(url, false)
        const removeSpy = mockRemove()

        const result = await closeOldDuplicateTabs(newTabId, url, level)

        expect(result._unsafeUnwrap()).toBe(closes ? 1 : 0)
        expect(removeSpy).toHaveBeenCalledTimes(closes ? 1 : 0)
        expect(removeSpy).not.toHaveBeenCalledWith(newTabId)
        if (closes) {
          expect(removeSpy).toHaveBeenCalledWith(oldTabId)
        }
      }
    )

    it('closes existing tabs with the same path ignoring query and hash', async () => {
      const oldTabId = await createTab('https://example.com/path?a=1#x', false)
      const newTabId = await createTab('https://example.com/path?b=2', false)
      const removeSpy = mockRemove()

      const result = await closeOldDuplicateTabs(newTabId, 'https://example.com/path?b=2', 'path')

      expect(result._unsafeUnwrap()).toBe(1)
      expect(removeSpy).toHaveBeenCalledWith(oldTabId)
      expect(removeSpy).not.toHaveBeenCalledWith(newTabId)
    })

    it('does not close tabs with a different path', async () => {
      await createTab('https://example.com/other', false)
      const newTabId = await createTab('https://example.com/path', false)
      const removeSpy = mockRemove()

      const result = await closeOldDuplicateTabs(newTabId, 'https://example.com/path', 'path')

      expect(result._unsafeUnwrap()).toBe(0)
      expect(removeSpy).not.toHaveBeenCalled()
    })

    it('does not close pinned tabs', async () => {
      await createTab('https://example.com/path', true)
      const newTabId = await createTab('https://example.com/path', false)
      const removeSpy = mockRemove()

      const result = await closeOldDuplicateTabs(newTabId, 'https://example.com/path', 'path')

      expect(result._unsafeUnwrap()).toBe(0)
      expect(removeSpy).not.toHaveBeenCalled()
    })

    it('closes every duplicate when there are several', async () => {
      const a = await createTab('https://example.com/path?a=1', false)
      const b = await createTab('https://example.com/path#b', false)
      const newTabId = await createTab('https://example.com/path', false)
      const removeSpy = mockRemove()

      const result = await closeOldDuplicateTabs(newTabId, 'https://example.com/path', 'path')

      expect(result._unsafeUnwrap()).toBe(2)
      expect(removeSpy).toHaveBeenCalledWith(a)
      expect(removeSpy).toHaveBeenCalledWith(b)
    })

    it('does not count tabs that failed to close', async () => {
      await createTab('https://example.com/path?a=1', false)
      const newTabId = await createTab('https://example.com/path', false)
      vi.spyOn(fakeBrowser.tabs, 'remove').mockRejectedValue(new Error('permission denied'))

      const result = await closeOldDuplicateTabs(newTabId, 'https://example.com/path', 'path')

      expect(result._unsafeUnwrap()).toBe(0)
    })

    it('returns err when querying tabs fails', async () => {
      vi.spyOn(fakeBrowser.tabs, 'query').mockRejectedValue(new Error('boom'))

      const result = await closeOldDuplicateTabs(1, 'https://example.com/path', 'path')

      expect(result._unsafeUnwrapErr()).toBe('unknown')
    })
  })
}
