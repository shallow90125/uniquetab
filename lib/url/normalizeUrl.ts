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
    it('http を https に統一する', () => {
      expect(normalizeUrl('http://example.com/')).toBe('https://example.com/')
    })

    it('先頭の www. を削除する', () => {
      expect(normalizeUrl('https://www.example.com/')).toBe('https://example.com/')
    })

    it('末尾のスラッシュを削除する（ルート以外）', () => {
      expect(normalizeUrl('https://example.com/path/')).toBe('https://example.com/path')
    })

    it('ルートはスラッシュ有無を問わず同一正規形になる', () => {
      expect(normalizeUrl('https://example.com')).toBe('https://example.com/')
      expect(normalizeUrl('https://example.com/')).toBe('https://example.com/')
    })

    it('ハッシュを削除する', () => {
      expect(normalizeUrl('https://example.com/path#section')).toBe('https://example.com/path')
    })

    it('クエリパラメータは保持する', () => {
      expect(normalizeUrl('https://example.com/path?a=1')).toBe('https://example.com/path?a=1')
    })

    it('複数の規則を同時に適用する', () => {
      expect(normalizeUrl('http://www.example.com/path/#x')).toBe('https://example.com/path')
    })

    it('不正な URL は原文を返す', () => {
      expect(normalizeUrl('not a url')).toBe('not a url')
    })
  })
}
