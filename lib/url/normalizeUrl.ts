export function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url)

    const protocol = parsed.protocol === 'http:' ? 'https:' : parsed.protocol

    const host = parsed.host.replace(/^www\./, '')

    const pathname =
      parsed.pathname !== '/' && parsed.pathname.endsWith('/')
        ? parsed.pathname.slice(0, -1)
        : parsed.pathname

    return `${protocol}//${host}${pathname}${parsed.search}`
  } catch {
    return url
  }
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('normalizeUrl', () => {
    it('converts http to https', () => {
      expect(normalizeUrl('http://example.com/')).toBe('https://example.com/')
    })

    it('removes a leading www.', () => {
      expect(normalizeUrl('https://www.example.com/')).toBe('https://example.com/')
    })

    it('removes a trailing slash (except for the root)', () => {
      expect(normalizeUrl('https://example.com/path/')).toBe('https://example.com/path')
    })

    it('normalizes the root to the same form with or without a slash', () => {
      expect(normalizeUrl('https://example.com')).toBe('https://example.com/')
      expect(normalizeUrl('https://example.com/')).toBe('https://example.com/')
    })

    it('removes the hash', () => {
      expect(normalizeUrl('https://example.com/path#section')).toBe('https://example.com/path')
    })

    it('keeps query parameters', () => {
      expect(normalizeUrl('https://example.com/path?a=1')).toBe('https://example.com/path?a=1')
    })

    it('applies several rules at once', () => {
      expect(normalizeUrl('http://www.example.com/path/#x')).toBe('https://example.com/path')
    })

    it('returns the input as is for an invalid URL', () => {
      expect(normalizeUrl('not a url')).toBe('not a url')
    })
  })
}
