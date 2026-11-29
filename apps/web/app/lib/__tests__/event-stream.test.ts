import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { keepStream } from '~/lib/event-stream'

class FakeSource {
  readyState = 1
  closed = false
  onopen: (() => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onerror: (() => void) | null = null

  close() {
    this.closed = true
    this.readyState = 2
  }

  fail(state: number) {
    this.readyState = state
    this.onerror?.()
  }
}

describe('keepStream', () => {
  let sources: FakeSource[]
  const open = () => {
    const source = new FakeSource()
    sources.push(source)
    return source as unknown as EventSource
  }

  beforeEach(() => {
    vi.useFakeTimers()
    sources = []
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('opens one stream and hands messages to the listener', () => {
    const onMessage = vi.fn()
    keepStream({ open, onMessage, refresh: vi.fn().mockResolvedValue(undefined) })

    sources[0]!.onmessage?.({ data: '{"chatId":"c"}' } as MessageEvent)

    expect(sources).toHaveLength(1)
    expect(onMessage).toHaveBeenCalledTimes(1)
  })

  it('leaves the browser to reconnect while the stream is still connecting', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined)
    keepStream({ open, onMessage: vi.fn(), refresh })

    sources[0]!.fail(0)
    await vi.advanceTimersByTimeAsync(5000)

    expect(refresh).not.toHaveBeenCalled()
    expect(sources).toHaveLength(1)
  })

  it('refreshes the session and opens a new stream after the server closed it', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined)
    keepStream({ open, onMessage: vi.fn(), refresh, baseDelayMs: 1000 })

    sources[0]!.fail(2)
    await vi.advanceTimersByTimeAsync(999)
    expect(sources).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(2)

    expect(refresh).toHaveBeenCalledTimes(1)
    expect(sources).toHaveLength(2)
  })

  it('still reconnects when the refresh itself fails', async () => {
    const refresh = vi.fn().mockRejectedValue(new Error('offline'))
    keepStream({ open, onMessage: vi.fn(), refresh, baseDelayMs: 1000 })

    sources[0]!.fail(2)
    await vi.advanceTimersByTimeAsync(1100)

    expect(sources).toHaveLength(2)
  })

  it('waits longer after each failure and starts over once a stream opens', async () => {
    keepStream({ open, onMessage: vi.fn(), refresh: vi.fn().mockResolvedValue(undefined), baseDelayMs: 1000, maxDelayMs: 4000 })

    sources[0]!.fail(2)
    await vi.advanceTimersByTimeAsync(1001)
    sources[1]!.fail(2)
    await vi.advanceTimersByTimeAsync(1999)
    expect(sources).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(2)
    expect(sources).toHaveLength(3)

    sources[2]!.onopen?.()
    sources[2]!.fail(2)
    await vi.advanceTimersByTimeAsync(1001)
    expect(sources).toHaveLength(4)
  })

  it('never schedules two reconnects for one failure', async () => {
    keepStream({ open, onMessage: vi.fn(), refresh: vi.fn().mockResolvedValue(undefined), baseDelayMs: 1000 })

    sources[0]!.fail(2)
    sources[0]!.fail(2)
    await vi.advanceTimersByTimeAsync(1500)

    expect(sources).toHaveLength(2)
  })

  it('stops for good after close', async () => {
    const handle = keepStream({ open, onMessage: vi.fn(), refresh: vi.fn().mockResolvedValue(undefined), baseDelayMs: 1000 })

    sources[0]!.fail(2)
    handle.close()
    await vi.advanceTimersByTimeAsync(5000)

    expect(sources).toHaveLength(1)
    expect(sources[0]!.closed).toBe(true)
  })
})
