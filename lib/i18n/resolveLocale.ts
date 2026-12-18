import type { Language, Locale } from './types'

export function resolveLocale(language: Language, uiLanguage: string): Locale {
  if (language !== 'auto') {
    return language
  }
  return uiLanguage === 'ja' || uiLanguage.startsWith('ja-') ? 'ja' : 'en'
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('resolveLocale', () => {
    it.each(['en', 'ja'] as const)('uses the explicitly selected locale %s', (locale) => {
      expect(resolveLocale(locale, 'fr')).toBe(locale)
    })

    it.each(['ja', 'ja-JP'])('resolves auto to ja for the UI language %s', (uiLanguage) => {
      expect(resolveLocale('auto', uiLanguage)).toBe('ja')
    })

    it.each(['en', 'en-US', 'fr', ''])(
      'resolves auto to en for the UI language %s',
      (uiLanguage) => {
        expect(resolveLocale('auto', uiLanguage)).toBe('en')
      }
    )
  })
}
