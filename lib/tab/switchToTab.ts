import type { ResultAsync } from 'neverthrow'
import { ResultAsync as ResultAsyncImpl } from 'neverthrow'
import { browser } from 'wxt/browser'

import { toTabOpError } from './toTabOpError'
import type { TabOpError } from './types'

export function switchToTab(tabId: number): ResultAsync<void, TabOpError> {
  const run = async (): Promise<void> => {
    await browser.tabs.update(tabId, { active: true })
    const tab = await browser.tabs.get(tabId)
    if (tab.windowId !== undefined) {
      await browser.windows.update(tab.windowId, { focused: true })
    }
  }
  return ResultAsyncImpl.fromPromise(run(), toTabOpError)
}

if (import.meta.vitest) {
  const { describe, expect, it, vi } = import.meta.vitest
  const { fakeBrowser } = await import('wxt/testing/fake-browser')

  describe('switchToTab', () => {
    it('activates the tab and focuses its window', async () => {
      const tab = await fakeBrowser.tabs.create({ active: false, url: 'https://example.com/' })
      const updateSpy = vi.spyOn(fakeBrowser.tabs, 'update')
      const windowSpy = vi.spyOn(fakeBrowser.windows, 'update')

      const result = await switchToTab(tab.id ?? -1)
      expect(result.isOk()).toBe(true)
      expect(updateSpy).toHaveBeenCalledWith(tab.id, { active: true })
      expect(windowSpy).toHaveBeenCalledWith(tab.windowId, { focused: true })

      updateSpy.mockRestore()
      windowSpy.mockRestore()
    })

    it('returns tab-not-found for a missing tab', async () => {
      const result = await switchToTab(999_999)
      expect(result.isErr()).toBe(true)
      expect(result._unsafeUnwrapErr()).toBe('tab-not-found')
    })
  })
}
