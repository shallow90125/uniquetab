import type { ResultAsync } from 'neverthrow'
import { ResultAsync as ResultAsyncImpl } from 'neverthrow'

import { delay } from '../async/delay'
import { withRetry } from '../async/withRetry'
import { removeTab } from './removeTab'
import { switchToTab } from './switchToTab'
import type { TabOpError } from './types'

const RETRY_OPTIONS = { attempts: 3, delayMs: 1000, timeoutMs: 5000 }
const SWITCH_DELAY_MS = 100

export function switchToPinnedTab(
  pinnedTabId: number,
  newTabId: number
): ResultAsync<void, TabOpError> {
  return withRetry(() => switchToTab(pinnedTabId), RETRY_OPTIONS)
    .andThen(() => ResultAsyncImpl.fromSafePromise(delay(SWITCH_DELAY_MS)))
    .andThen(() => removeTab(newTabId))
}

if (import.meta.vitest) {
  const { describe, expect, it, vi } = import.meta.vitest
  const { fakeBrowser } = await import('wxt/testing/fake-browser')

  describe('switchToPinnedTab', () => {
    it('switches to the pinned tab and removes the new tab', async () => {
      const pinned = await fakeBrowser.tabs.create({
        active: false,
        pinned: true,
        url: 'https://example.com/',
      })
      const newTab = await fakeBrowser.tabs.create({ active: true, url: 'https://example.com/' })
      const updateSpy = vi.spyOn(fakeBrowser.tabs, 'update')
      const removeSpy = vi.spyOn(fakeBrowser.tabs, 'remove').mockResolvedValue(undefined)

      const result = await switchToPinnedTab(pinned.id ?? -1, newTab.id ?? -1)
      expect(result.isOk()).toBe(true)

      expect(updateSpy).toHaveBeenCalledWith(pinned.id, { active: true })
      expect(removeSpy).toHaveBeenCalledWith(newTab.id)

      updateSpy.mockRestore()
      removeSpy.mockRestore()
    })
  })
}
