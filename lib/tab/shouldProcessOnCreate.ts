import type { TabSnapshot } from './types'

export function shouldProcessOnCreate(tab: TabSnapshot): boolean {
  if (tab.pinned) {
    return false
  }
  const { url } = tab
  if (!url || url === 'chrome://newtab/' || url === 'about:blank') {
    return false
  }
  return true
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest

  const makeTab = (overrides: Partial<TabSnapshot>): TabSnapshot => ({
    pinned: false,
    ...overrides,
  })

  describe('shouldProcessOnCreate', () => {
    it('skips pinned tabs', () => {
      expect(shouldProcessOnCreate(makeTab({ pinned: true, url: 'https://example.com' }))).toBe(
        false
      )
    })

    it('skips when the URL is unset', () => {
      expect(shouldProcessOnCreate(makeTab({ url: undefined }))).toBe(false)
    })

    it.each(['chrome://newtab/', 'about:blank'])('skips an unsettled URL: %s', (url) => {
      expect(shouldProcessOnCreate(makeTab({ url }))).toBe(false)
    })

    it('processes an unpinned tab with a settled URL', () => {
      expect(shouldProcessOnCreate(makeTab({ url: 'https://example.com' }))).toBe(true)
    })
  })
}
