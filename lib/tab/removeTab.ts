import { ResultAsync as ResultAsyncImpl, errAsync, okAsync } from 'neverthrow'
import type { ResultAsync } from 'neverthrow'
import { browser } from 'wxt/browser'

import { toTabOpError } from './toTabOpError'
import type { TabOpError } from './types'

export function removeTab(tabId: number): ResultAsync<void, TabOpError> {
  return ResultAsyncImpl.fromPromise(browser.tabs.remove(tabId), toTabOpError).orElse((error) =>
    error === 'tab-not-found'
      ? okAsync<void, TabOpError>(undefined)
      : errAsync<void, TabOpError>(error)
  )
}

if (import.meta.vitest) {
  const { describe, expect, it, vi } = import.meta.vitest
  const { fakeBrowser } = await import('wxt/testing')

  describe('removeTab', () => {
    it('tabs.remove を呼び成功を返す', async () => {
      const removeSpy = vi.spyOn(fakeBrowser.tabs, 'remove').mockResolvedValue(undefined)
      const result = await removeTab(123)
      expect(result.isOk()).toBe(true)
      expect(removeSpy).toHaveBeenCalledWith(123)
      removeSpy.mockRestore()
    })

    it('既に閉じられたタブ（No tab with id）は成功扱い', async () => {
      const removeSpy = vi
        .spyOn(fakeBrowser.tabs, 'remove')
        .mockRejectedValue(new Error('No tab with id: 123'))
      const result = await removeTab(123)
      expect(result.isOk()).toBe(true)
      removeSpy.mockRestore()
    })

    it('その他のエラーは握り潰さず err を返す', async () => {
      const removeSpy = vi
        .spyOn(fakeBrowser.tabs, 'remove')
        .mockRejectedValue(new Error('permission denied'))
      const result = await removeTab(123)
      expect(result.isErr()).toBe(true)
      expect(result._unsafeUnwrapErr()).toBe('unknown')
      removeSpy.mockRestore()
    })
  })
}
