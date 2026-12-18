import { isInternalUrl } from './isInternalUrl'

export function isMergeableUrl(url: string): boolean {
  if (!url || url === 'chrome://newtab/' || url === 'about:blank') {
    return false
  }
  return !isInternalUrl(url)
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('isMergeableUrl', () => {
    it.each([
      '',
      'chrome://newtab/',
      'about:blank',
      'chrome://settings',
      'moz-extension://abc/page.html',
    ])('returns false for an excluded URL: %s', (url) => {
      expect(isMergeableUrl(url)).toBe(false)
    })

    it.each(['https://example.com', 'http://example.com/path'])(
      'returns true for a regular URL: %s',
      (url) => {
        expect(isMergeableUrl(url)).toBe(true)
      }
    )
  })
}
