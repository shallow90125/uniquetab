import type { TabChangeInfo, TabSnapshot } from './types'

export type UpdateDecision = {
  process: boolean
  url: string | null
}

const SKIP: UpdateDecision = { process: false, url: null }

export function shouldProcessOnUpdate(changeInfo: TabChangeInfo, tab: TabSnapshot): UpdateDecision {
  if (tab.pinned) {
    return SKIP
  }

  const isReady = (url: string | undefined): url is string =>
    url !== undefined && url !== '' && url !== 'chrome://newtab/' && url !== 'about:blank'

  const urlChanged = isReady(changeInfo.url)
  const loadingComplete = changeInfo.status === 'complete' && isReady(tab.url)

  if (!urlChanged && !loadingComplete) {
    return SKIP
  }

  const url = changeInfo.url ?? tab.url ?? null
  return { process: true, url }
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest

  const makeTab = (overrides: Partial<TabSnapshot>): TabSnapshot => ({
    pinned: false,
    ...overrides,
  })

  describe('shouldProcessOnUpdate', () => {
    it('skips pinned tabs', () => {
      expect(
        shouldProcessOnUpdate(
          { status: 'complete' },
          makeTab({ pinned: true, url: 'https://example.com' })
        )
      ).toEqual(SKIP)
    })

    it('processes the changed URL when the URL changes', () => {
      expect(
        shouldProcessOnUpdate({ url: 'https://example.com/a' }, makeTab({ url: 'https://old.com' }))
      ).toEqual({
        process: true,
        url: 'https://example.com/a',
      })
    })

    it('processes the current URL when loading completes', () => {
      expect(
        shouldProcessOnUpdate({ status: 'complete' }, makeTab({ url: 'https://example.com' }))
      ).toEqual({
        process: true,
        url: 'https://example.com',
      })
    })

    it('skips when the changed URL is unsettled', () => {
      expect(
        shouldProcessOnUpdate({ url: 'chrome://newtab/' }, makeTab({ url: 'chrome://newtab/' }))
      ).toEqual(SKIP)
    })

    it('skips a status-only change with an unsettled URL', () => {
      expect(
        shouldProcessOnUpdate({ status: 'complete' }, makeTab({ url: 'about:blank' }))
      ).toEqual(SKIP)
    })

    it('skips an unrelated changeInfo (no status or url)', () => {
      expect(shouldProcessOnUpdate({}, makeTab({ url: 'https://example.com' }))).toEqual(SKIP)
    })
  })
}
