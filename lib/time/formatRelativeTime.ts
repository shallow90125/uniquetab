const MINUTE_MS = 60_000
const HOUR_MS = 3_600_000
const DAY_MS = 86_400_000

export function formatRelativeTime(target: Date, now: Date, locale: string): string {
  const diffMs = now.getTime() - target.getTime()
  const diffMins = Math.floor(diffMs / MINUTE_MS)
  const diffHours = Math.floor(diffMs / HOUR_MS)
  const diffDays = Math.floor(diffMs / DAY_MS)

  if (diffMins < 1) {
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(0, 'second')
  }
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'always' })
  if (diffMins < 60) {
    return relative.format(-diffMins, 'minute')
  }
  if (diffHours < 24) {
    return relative.format(-diffHours, 'hour')
  }
  if (diffDays < 7) {
    return relative.format(-diffDays, 'day')
  }
  return target.toLocaleDateString(locale, {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  const now = new Date('2026-06-05T12:00:00Z')

  describe('formatRelativeTime', () => {
    describe.each([
      {
        absolute: /2026/,
        days: '3 days ago',
        hours: '3 hours ago',
        locale: 'en',
        minutes: '30 minutes ago',
        now: 'now',
        oneHour: '1 hour ago',
        oneMinute: '1 minute ago',
      },
      {
        absolute: /2026/,
        days: '3 日前',
        hours: '3 時間前',
        locale: 'ja',
        minutes: '30 分前',
        now: '今',
        oneHour: '1 時間前',
        oneMinute: '1 分前',
      },
    ])('$locale', (expected) => {
      const format = (iso: string) => formatRelativeTime(new Date(iso), now, expected.locale)

      it('formats under 1 minute as now', () => {
        expect(format('2026-06-05T11:59:30Z')).toBe(expected.now)
      })

      it('formats 1 minute to under 1 hour in minutes', () => {
        expect(format('2026-06-05T11:30:00Z')).toBe(expected.minutes)
      })

      it('boundary: formats exactly 1 minute ago in minutes', () => {
        expect(format('2026-06-05T11:59:00Z')).toBe(expected.oneMinute)
      })

      it('formats 1 hour to under 24 hours in hours', () => {
        expect(format('2026-06-05T09:00:00Z')).toBe(expected.hours)
      })

      it('boundary: formats exactly 60 minutes ago in hours', () => {
        expect(format('2026-06-05T11:00:00Z')).toBe(expected.oneHour)
      })

      it('formats 24 hours to under 7 days in days', () => {
        expect(format('2026-06-02T12:00:00Z')).toBe(expected.days)
      })

      it('returns an absolute date for 7 days or more', () => {
        expect(format('2026-05-20T12:00:00Z')).toMatch(expected.absolute)
      })
    })

    it('formats the absolute date in the given locale', () => {
      const target = new Date('2026-05-20T12:00:00Z')
      expect(formatRelativeTime(target, now, 'en')).not.toBe(formatRelativeTime(target, now, 'ja'))
    })
  })
}
