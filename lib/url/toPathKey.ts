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
    it('クエリパラメータを除く', () => {
      expect(toPathKey('https://example.com/path?a=1&b=2')).toBe('https://example.com/path')
    })

    it('ハッシュを除く', () => {
      expect(toPathKey('https://example.com/path#section')).toBe('https://example.com/path')
    })

    it('クエリとハッシュを同時に除く', () => {
      expect(toPathKey('https://example.com/path?a=1#section')).toBe('https://example.com/path')
    })

    it('normalizeUrl と同じ規則で正規化する', () => {
      expect(toPathKey('http://www.example.com/path/?a=1')).toBe('https://example.com/path')
    })

    it('パスが異なれば別のキーになる', () => {
      expect(toPathKey('https://example.com/a?x=1')).not.toBe(
        toPathKey('https://example.com/b?x=1')
      )
    })

    it('不正な URL は原文を返す', () => {
      expect(toPathKey('not a url')).toBe('not a url')
    })
  })
}
