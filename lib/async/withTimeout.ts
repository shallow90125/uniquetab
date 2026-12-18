import { ResultAsync, err } from 'neverthrow'
import type { Result } from 'neverthrow'

import type { TabOpError } from '../tab/types'

export function withTimeout<T>(
  op: ResultAsync<T, TabOpError>,
  ms: number
): ResultAsync<T, TabOpError> {
  const raced = new Promise<Result<T, TabOpError>>((resolve) => {
    const timer = setTimeout(() => {
      resolve(err('timeout'))
    }, ms)
    op.then(
      (result) => {
        clearTimeout(timer)
        resolve(result)
      },
      () => {
        clearTimeout(timer)
        resolve(err('unknown'))
      }
    )
  })
  return ResultAsync.fromSafePromise(raced).andThen((result) => result)
}

if (import.meta.vitest) {
  const { describe, expect, it, vi } = import.meta.vitest
  const { okAsync } = await import('neverthrow')

  describe('withTimeout', () => {
    it('returns the result as is when it resolves in time', async () => {
      const result = await withTimeout(okAsync<number, TabOpError>(42), 1000)
      expect(result.isOk()).toBe(true)
      expect(result._unsafeUnwrap()).toBe(42)
    })

    it('returns timeout when the deadline passes', async () => {
      vi.useFakeTimers()
      const slow = ResultAsync.fromSafePromise<number, TabOpError>(new Promise<number>(() => {}))
      const promise = withTimeout(slow, 5000)
      await vi.advanceTimersByTimeAsync(5000)
      const result = await promise
      expect(result.isErr()).toBe(true)
      expect(result._unsafeUnwrapErr()).toBe('timeout')
      vi.useRealTimers()
    })
  })
}
