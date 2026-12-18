const INTERNAL_SCHEMES = [
  'chrome:',
  'chrome-extension:',
  'about:',
  'edge:',
  'moz-extension:',
] as const

export function isInternalUrl(url: string): boolean {
  return INTERNAL_SCHEMES.some((scheme) => url.startsWith(scheme))
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('isInternalUrl', () => {
    it.each([
      'chrome://newtab/',
      'chrome-extension://abc/page.html',
      'about:blank',
      'edge://settings',
      'moz-extension://abc/page.html',
    ])('returns true for an internal URL: %s', (url) => {
      expect(isInternalUrl(url)).toBe(true)
    })

    it.each(['https://example.com', 'http://example.com', 'file:///tmp/a.html'])(
      'returns false for a regular URL: %s',
      (url) => {
        expect(isInternalUrl(url)).toBe(false)
      }
    )
  })
}
