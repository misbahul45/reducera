const CLOSED = 2

export interface StreamHandle {
  close: () => void
}

export interface StreamOptions {
  open: () => EventSource
  onMessage: (event: MessageEvent) => void
  refresh: () => Promise<unknown>
  baseDelayMs?: number
  maxDelayMs?: number
}

export function keepStream({ open, onMessage, refresh, baseDelayMs = 1000, maxDelayMs = 30000 }: StreamOptions): StreamHandle {
  let source: EventSource | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let delay = baseDelayMs
  let stopped = false

  const retry = () => {
    if (stopped || timer) return
    timer = setTimeout(async () => {
      timer = undefined
      await refresh().catch(() => undefined)
      connect()
    }, delay)
    delay = Math.min(delay * 2, maxDelayMs)
  }

  const connect = () => {
    if (stopped) return
    const next = open()
    source = next
    next.onopen = () => {
      delay = baseDelayMs
    }
    next.onmessage = onMessage
    next.onerror = () => {
      if (next.readyState === CLOSED) retry()
    }
  }

  connect()

  return {
    close() {
      stopped = true
      if (timer) clearTimeout(timer)
      source?.close()
    },
  }
}
