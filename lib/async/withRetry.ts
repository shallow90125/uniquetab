import type { Result, ResultAsync } from 'neverthrow'
import { ResultAsync as ResultAsyncImpl } from 'neverthrow'

import type { TabOpError } from '../tab/types'
import { delay } from './delay'
import { withTimeout } from './withTimeout'

export type RetryOptions = {
  attempts: number
  delayMs: number
  timeoutMs: number
}

export function withRetry<T>(
  op: () => ResultAsync<T, TabOpError>,
  options: RetryOptions
): ResultAsync<T, TabOpError> {
  const run = async (): Promise<Result<T, TabOpError>> => {
    let last = await withTimeout(op(), options.timeoutMs)
    for (let attempt = 2; attempt <= options.attempts; attempt++) {
      if (last.isOk()) {
        return last
      }
      await delay(options.delayMs)
      last = await withTimeout(op(), options.timeoutMs)
    }
    return last
  }
  return ResultAsyncImpl.fromSafePromise(run()).andThen((result) => result)
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  const { errAsync, okAsync } = await import('neverthrow')

  const options: RetryOptions = { attempts: 3, delayMs: 1, timeoutMs: 1000 }

  describe('withRetry', () => {
    it('returns after one attempt when the first attempt succeeds', async () => {
      let calls = 0
      const result = await withRetry(() => {
        calls++
        return okAsync<number, TabOpError>(1)
      }, options)
      expect(result._unsafeUnwrap()).toBe(1)
      expect(calls).toBe(1)
    })

    it('stops trying once an attempt succeeds', async () => {
      let calls = 0
      const result = await withRetry(() => {
        calls++
        return calls < 3 ? errAsync<number, TabOpError>('unknown') : okAsync<number, TabOpError>(7)
      }, options)
      expect(result._unsafeUnwrap()).toBe(7)
      expect(calls).toBe(3)
    })

    it('tries attempts times and propagates the last error when all attempts fail', async () => {
      let calls = 0
      const result = await withRetry(() => {
        calls++
        return errAsync<number, TabOpError>('tab-not-found')
      }, options)
      expect(result.isErr()).toBe(true)
      expect(result._unsafeUnwrapErr()).toBe('tab-not-found')
      expect(calls).toBe(3)
    })
  })
}
