import type { MatchLevel } from './types'

export function toMatchKey(url: string, level: MatchLevel): string {
  try {
    const parsed = new URL(url)
    const protocol = parsed.protocol === 'http:' ? 'https:' : parsed.protocol
    const origin = `${protocol}//${parsed.host.replace(/^www\./, '')}`
    if (level === 'origin') {
      return origin
    }
    const pathname =
      parsed.pathname !== '/' && parsed.pathname.endsWith('/')
        ? parsed.pathname.slice(0, -1)
        : parsed.pathname
    if (level === 'path') {
      return origin + pathname
    }
    if (level === 'query') {
      return origin + pathname + parsed.search
    }
    return origin + pathname + parsed.search + parsed.hash
  } catch {
    return url
  }
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  const url = 'https://example.com/path?a=1#section'

  describe('toMatchKey', () => {
    it.each([
      ['origin', 'https://example.com'],
      ['path', 'https://example.com/path'],
      ['query', 'https://example.com/path?a=1'],
      ['fragment', 'https://example.com/path?a=1#section'],
    ] as const)('keeps the URL up to the %s', (level, expected) => {
      expect(toMatchKey(url, level)).toBe(expected)
    })

    it('converts http to https', () => {
      expect(toMatchKey('http://example.com/', 'query')).toBe('https://example.com/')
    })

    it('keeps schemes other than http', () => {
      expect(toMatchKey('ftp://example.com/a', 'path')).toBe('ftp://example.com/a')
    })

    it('removes a leading www.', () => {
      expect(toMatchKey('https://www.example.com/', 'query')).toBe('https://example.com/')
    })

    it('keeps the port', () => {
      expect(toMatchKey('https://example.com:8080/a', 'origin')).toBe('https://example.com:8080')
    })

    it('removes a trailing slash except for the root', () => {
      expect(toMatchKey('https://example.com/path/', 'path')).toBe('https://example.com/path')
    })

    it('normalizes the root to the same form with or without a slash', () => {
      expect(toMatchKey('https://example.com', 'path')).toBe('https://example.com/')
      expect(toMatchKey('https://example.com/', 'path')).toBe('https://example.com/')
    })

    it('applies several rules at once', () => {
      expect(toMatchKey('http://www.example.com/path/?a=1#x', 'query')).toBe(
        'https://example.com/path?a=1'
      )
    })

    it('distinguishes different queries at the query level', () => {
      expect(toMatchKey('https://example.com/a?x=1', 'query')).not.toBe(
        toMatchKey('https://example.com/a?x=2', 'query')
      )
    })

    it('distinguishes different fragments at the fragment level', () => {
      expect(toMatchKey('https://example.com/a#x', 'fragment')).not.toBe(
        toMatchKey('https://example.com/a#y', 'fragment')
      )
    })

    it('returns the input as is for an invalid URL', () => {
      expect(toMatchKey('not a url', 'query')).toBe('not a url')
    })
  })
}
