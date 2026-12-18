import type { Messages } from './types'

export function formatMessage(messages: Messages, key: string, substitutions: string[]): string {
  const entry = messages[key]
  if (entry === undefined) {
    return ''
  }
  const placeholders = new Map(
    Object.entries(entry.placeholders ?? {}).map(([name, { content }]) => [
      name.toLowerCase(),
      content,
    ])
  )
  return entry.message
    .replace(
      /\$([\w@]+)\$/g,
      (match, name: string) => placeholders.get(name.toLowerCase()) ?? match
    )
    .replace(/\$(\$|[1-9])/g, (_, token: string) =>
      token === '$' ? '$' : (substitutions[Number(token) - 1] ?? '')
    )
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('formatMessage', () => {
    it('returns the message for the key', () => {
      expect(formatMessage({ hello: { message: 'Hello' } }, 'hello', [])).toBe('Hello')
    })

    it('returns an empty string for a missing key', () => {
      expect(formatMessage({}, 'missing', [])).toBe('')
    })

    it('replaces named placeholders with substitutions', () => {
      const messages = {
        version: { message: 'Version $VERSION$', placeholders: { version: { content: '$1' } } },
      }
      expect(formatMessage(messages, 'version', ['2.0.0'])).toBe('Version 2.0.0')
    })

    it('matches placeholder names case-insensitively', () => {
      const messages = {
        greet: { message: '$Name$ and $NAME$', placeholders: { name: { content: '$1' } } },
      }
      expect(formatMessage(messages, 'greet', ['A'])).toBe('A and A')
    })

    it('replaces numbered substitutions in the message', () => {
      expect(formatMessage({ pair: { message: '$2 / $1' } }, 'pair', ['a', 'b'])).toBe('b / a')
    })

    it('replaces a missing substitution with an empty string', () => {
      expect(formatMessage({ one: { message: '[$1]' } }, 'one', [])).toBe('[]')
    })

    it('turns $$ into a literal $', () => {
      expect(formatMessage({ cost: { message: '$$5' } }, 'cost', [])).toBe('$5')
    })
  })
}
