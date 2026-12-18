import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

import type { Messages } from '@/lib/i18n/types'

const localesDir = resolve(import.meta.dirname, '../public/_locales')

const readMessages = (locale: string): Messages =>
  JSON.parse(readFileSync(resolve(localesDir, locale, 'messages.json'), 'utf8'))

const locales = readdirSync(localesDir)
const defaultMessages = readMessages('en')

describe('locales', () => {
  it('provides English and Japanese', () => {
    expect(locales.toSorted()).toEqual(['en', 'ja'])
  })

  it.each(['extName', 'extDescription'])('defines the manifest message %s', (key) => {
    expect(defaultMessages[key]?.message).toBeTruthy()
  })

  describe.each(locales)('%s', (locale) => {
    const messages = readMessages(locale)

    it('has the same keys as the default locale', () => {
      expect(Object.keys(messages).toSorted()).toEqual(Object.keys(defaultMessages).toSorted())
    })

    it('has no empty messages', () => {
      expect(Object.values(messages).filter(({ message }) => message.trim() === '')).toEqual([])
    })

    it('has the same placeholders as the default locale', () => {
      for (const [key, { placeholders }] of Object.entries(defaultMessages)) {
        expect(Object.keys(messages[key]?.placeholders ?? {}).toSorted()).toEqual(
          Object.keys(placeholders ?? {}).toSorted()
        )
      }
    })
  })
})
