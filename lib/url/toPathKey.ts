import { normalizeUrl } from './normalizeUrl'

export function toPathKey(url: string): string {
  try {
    const parsed = new URL(url)
    return normalizeUrl(`${parsed.protocol}//${parsed.host}${parsed.pathname}`)
  } catch {
    return url
  }
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('toPathKey', () => {
    it('removes query parameters', () => {
      expect(toPathKey('https://example.com/path?a=1&b=2')).toBe('https://example.com/path')
    })

    it('removes the hash', () => {
      expect(toPathKey('https://example.com/path#section')).toBe('https://example.com/path')
    })

    it('removes both query and hash', () => {
      expect(toPathKey('https://example.com/path?a=1#section')).toBe('https://example.com/path')
    })

    it('normalizes with the same rules as normalizeUrl', () => {
      expect(toPathKey('http://www.example.com/path/?a=1')).toBe('https://example.com/path')
    })

    it('produces different keys for different paths', () => {
      expect(toPathKey('https://example.com/a?x=1')).not.toBe(
        toPathKey('https://example.com/b?x=1')
      )
    })

    it('returns the input as is for an invalid URL', () => {
      expect(toPathKey('not a url')).toBe('not a url')
    })
  })
}
