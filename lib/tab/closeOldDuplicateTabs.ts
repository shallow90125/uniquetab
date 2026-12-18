import type { ResultAsync } from 'neverthrow'
import { ResultAsync as ResultAsyncImpl } from 'neverthrow'
import { browser } from 'wxt/browser'

import { toPathKey } from '../url/toPathKey'
import { removeTab } from './removeTab'
import type { TabOpError } from './types'

export function closeOldDuplicateTabs(tabId: number, url: string): ResultAsync<number, TabOpError> {
  const key = toPathKey(url)
  return ResultAsyncImpl.fromPromise(
    browser.tabs.query({ pinned: false }),
    (): TabOpError => 'unknown'
  )
    .andThen((tabs) => {
      const targetIds = tabs.flatMap(({ id, url: tabUrl }) =>
        id !== undefined && id !== tabId && tabUrl !== undefined && toPathKey(tabUrl) === key
          ? [id]
          : []
      )
      return ResultAsyncImpl.fromSafePromise(Promise.all(targetIds.map((id) => removeTab(id))))
    })
    .map((results) => results.filter((result) => result.isOk()).length)
}

if (import.meta.vitest) {
  const { afterEach, beforeEach, describe, expect, it, vi } = import.meta.vitest
  const { fakeBrowser } = await import('wxt/testing')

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

    it('closes existing tabs with the same path ignoring query and hash', async () => {
      const oldTabId = await createTab('https://example.com/path?a=1#x', false)
      const newTabId = await createTab('https://example.com/path?b=2', false)
      const removeSpy = mockRemove()

      const result = await closeOldDuplicateTabs(newTabId, 'https://example.com/path?b=2')

      expect(result._unsafeUnwrap()).toBe(1)
      expect(removeSpy).toHaveBeenCalledWith(oldTabId)
      expect(removeSpy).not.toHaveBeenCalledWith(newTabId)
    })

    it('does not close tabs with a different path', async () => {
      await createTab('https://example.com/other', false)
      const newTabId = await createTab('https://example.com/path', false)
      const removeSpy = mockRemove()

      const result = await closeOldDuplicateTabs(newTabId, 'https://example.com/path')

      expect(result._unsafeUnwrap()).toBe(0)
      expect(removeSpy).not.toHaveBeenCalled()
    })

    it('does not close pinned tabs', async () => {
      await createTab('https://example.com/path', true)
      const newTabId = await createTab('https://example.com/path', false)
      const removeSpy = mockRemove()

      const result = await closeOldDuplicateTabs(newTabId, 'https://example.com/path')

      expect(result._unsafeUnwrap()).toBe(0)
      expect(removeSpy).not.toHaveBeenCalled()
    })

    it('closes every duplicate when there are several', async () => {
      const a = await createTab('https://example.com/path?a=1', false)
      const b = await createTab('https://example.com/path#b', false)
      const newTabId = await createTab('https://example.com/path', false)
      const removeSpy = mockRemove()

      const result = await closeOldDuplicateTabs(newTabId, 'https://example.com/path')

      expect(result._unsafeUnwrap()).toBe(2)
      expect(removeSpy).toHaveBeenCalledWith(a)
      expect(removeSpy).toHaveBeenCalledWith(b)
    })

    it('does not count tabs that failed to close', async () => {
      await createTab('https://example.com/path?a=1', false)
      const newTabId = await createTab('https://example.com/path', false)
      vi.spyOn(fakeBrowser.tabs, 'remove').mockRejectedValue(new Error('permission denied'))

      const result = await closeOldDuplicateTabs(newTabId, 'https://example.com/path')

      expect(result._unsafeUnwrap()).toBe(0)
    })

    it('returns err when querying tabs fails', async () => {
      vi.spyOn(fakeBrowser.tabs, 'query').mockRejectedValue(new Error('boom'))

      const result = await closeOldDuplicateTabs(1, 'https://example.com/path')

      expect(result._unsafeUnwrapErr()).toBe('unknown')
    })
  })
}
