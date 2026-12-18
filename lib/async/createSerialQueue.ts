export type SerialQueue = (task: () => Promise<void>) => Promise<void>

export function createSerialQueue(): SerialQueue {
  let tail: Promise<void> = Promise.resolve()

  return (task) => {
    const result = tail.then(task)
    tail = result.then(
      () => {},
      () => {}
    )
    return result
  }
}

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest
  describe('createSerialQueue', () => {
    it('runs tasks serially (never overlapping)', async () => {
      const queue = createSerialQueue()
      const events: string[] = []
      const make = (label: string) => async () => {
        events.push(`${label}:start`)
        await new Promise((resolve) => setTimeout(resolve, 5))
        events.push(`${label}:end`)
      }
      await Promise.all([queue(make('a')), queue(make('b'))])
      expect(events).toEqual(['a:start', 'a:end', 'b:start', 'b:end'])
    })

    it('prevents lost updates: two read-modify-writes are serialized', async () => {
      const queue = createSerialQueue()
      const store = { value: 0 }
      const increment = async () => {
        const current = store.value
        await new Promise((resolve) => setTimeout(resolve, 5))
        store.value = current + 1
      }
      await Promise.all([queue(increment), queue(increment)])
      expect(store.value).toBe(2)
    })

    it('runs later tasks even when a task rejects', async () => {
      const queue = createSerialQueue()
      let secondRan = false
      const failing = queue(() => Promise.reject(new Error('boom')))
      const second = queue(async () => {
        secondRan = true
      })
      await expect(failing).rejects.toThrow('boom')
      await second
      expect(secondRan).toBe(true)
    })
  })
}
