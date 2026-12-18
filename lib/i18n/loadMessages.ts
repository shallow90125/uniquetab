import { browser } from 'wxt/browser'

import type { Locale, Messages } from './types'

export async function loadMessages(locale: Locale): Promise<Messages> {
  const response = await fetch(browser.runtime.getURL(`/_locales/${locale}/messages.json`))
  return response.json()
}

if (import.meta.vitest) {
  const { afterEach, describe, expect, it, vi } = import.meta.vitest
  describe('loadMessages', () => {
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('fetches messages.json of the locale from the extension', async () => {
      const messages: Messages = { hello: { message: 'こんにちは' } }
      const fetchMock = vi.fn(() => Promise.resolve(new Response(JSON.stringify(messages))))
      vi.stubGlobal('fetch', fetchMock)

      expect(await loadMessages('ja')).toEqual(messages)
      expect(fetchMock).toHaveBeenCalledWith(browser.runtime.getURL('/_locales/ja/messages.json'))
    })
  })
}
