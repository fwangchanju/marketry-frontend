// 한 화면이 여러 날짜를 한꺼번에 받을 때 쓰는 줄. 서버 앞단은 한 사람당 초당 20건까지만 받아, 동시에 4개까지만, 0.1초 간격으로 시작한다.
const MAX_RUNNING = 4
const START_GAP_MS = 100

const waiting: { signal: AbortSignal; start: () => void }[] = []
let running = 0
let nextStartAt = 0

function startNext() {
  while (running < MAX_RUNNING) {
    const next = waiting.shift()
    if (!next) return
    // 이미 떠난 달의 요청은 간격을 쓰지 않고 바로 버린다.
    running += 1
    if (next.signal.aborted) {
      next.start()
      continue
    }
    const startAt = Math.max(Date.now(), nextStartAt)
    nextStartAt = startAt + START_GAP_MS
    setTimeout(next.start, startAt - Date.now())
  }
}

// 차례가 오기 전에 화면을 떠나거나 달을 바꾸면(signal) 받지 않는다.
export async function queued<T>(run: () => Promise<T>, signal: AbortSignal): Promise<T> {
  await new Promise<void>(resolve => {
    waiting.push({ signal, start: resolve })
    startNext()
  })
  try {
    signal.throwIfAborted()
    return await run()
  } finally {
    running -= 1
    startNext()
  }
}
