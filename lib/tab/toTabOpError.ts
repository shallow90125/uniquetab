import type { TabOpError } from './types'

export function toTabOpError(error: unknown): TabOpError {
  const message = error instanceof Error ? error.message : String(error)
  if (message.includes('No tab with id') || message.includes('Tab not found')) {
    return 'tab-not-found'
  }
  return 'unknown'
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('toTabOpError', () => {
    it("classifies the real browser's missing tab message as tab-not-found", () => {
      expect(toTabOpError(new Error('No tab with id: 42'))).toBe('tab-not-found')
    })

    it("classifies fakeBrowser's missing tab message as tab-not-found", () => {
      expect(toTabOpError(new Error('Tab not found'))).toBe('tab-not-found')
    })

    it('classifies other errors as unknown', () => {
      expect(toTabOpError(new Error('something else'))).toBe('unknown')
    })

    it('classifies non-Error values as unknown', () => {
      expect(toTabOpError('boom')).toBe('unknown')
    })
  })
}
