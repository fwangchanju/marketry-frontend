import { useEffect, useRef, useState } from 'react'
import { useHoldReload } from '@/hooks/useHoldReload'
import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'

export { koreaReplayTimes, regularSessionTimes } from '@/utils/replayTimes'

// MAP 하루 재생 — 그날 정규장의 스냅샷 시각을 차례로 넘겨 지도를 돌려 본다(2026-12-17 사용자 결정).
// 시장은 재생할 시각 목록과, 한 시각을 미리 받는 방법·받았는지 보는 방법만 넘긴다. 버튼·막대와 넘기는 규칙은 모든 시장이 같다.
export interface MapReplay {
  // 지금 재생할 수 있는 시각(오늘이면 지금까지).
  times: string[]
  // 막대가 나타내는 하루 전체 칸 수(정규장 09:00~15:30). 막대는 늘 이 길이이고, times 뒤의 칸은 아직 오지 않은 시간이다.
  slotCount: number
  isOpen: boolean
  toggleOpen: () => void
  isPlaying: boolean
  togglePlay: () => void
  index: number
  seek: (index: number) => void
  speed: ReplaySpeed
  cycleSpeed: () => void
  // 미리 받아 둔 시각 수(막대에 옅게 칠한다).
  loadedCount: number
  // 재생 막대가 열려 있으면 지금 보여 줄 시각, 닫혀 있으면 null.
  snapshotTime: string | null
  // 지금 칸을 읽어 줄 때 쓰는 시각(시계에 보이는 시각과 같다).
  shownTime: string
  // 마지막 칸을 읽어 줄 때 쓰는 시각.
  lastShownTime: string
  // 한 칸을 넘기는 간격(ms). 툴바 시계의 숫자 움직임을 이 시간에 맞춘다.
  stepMs: number
}

export type ReplaySpeed = 1 | 2 | 4

// 1x에서 한 칸(5분)을 넘기는 간격. 정규장 79칸이 약 40초에 끝난다.
const STEP_MS = 500
const PREFETCH_CONCURRENCY = 4
// 미리 받기는 이 간격마다 한 시각씩만 시작한다. 서버 앞단(nginx)은 한 사람당 초당 20건·순간 50건까지만 받아, 한꺼번에 보내면
// 429로 거절된다. GRAPH는 한 시각에 요청이 셋(전체·코스피·코스닥)이라 초당 15건 안쪽이 되게 잡았다(2026-12-17 운영 재현).
const PREFETCH_START_GAP_MS = 200
// 거절·실패한 시각은 이 간격으로 다시 받는다. 다 실패하면 재생은 그 시각에서 멈춰 서지 않고 넘어간다(지도는 그 시각을 따로 다시 받는 동안 앞 시각을 보여 준다).
const PREFETCH_RETRY_DELAYS_MS = [1000, 2000, 4000, 8000]
const wait = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms))
const NEXT_SPEED: Record<ReplaySpeed, ReplaySpeed> = { 1: 2, 2: 4, 4: 1 }

export function useMapReplay({ times, slotCount, isFrameReady, prefetchFrame, clockTimeOf }: {
  // 재생할 수 없으면 null(지난 기간 보기, 오늘 정규장 전 등).
  times: string[] | null
  slotCount: number
  isFrameReady: (snapshotTime: string) => boolean
  prefetchFrame: (snapshotTime: string) => Promise<unknown>
  // 저장된 시각과 시계에 보일 시각이 다른 시장(한국)만 넘긴다.
  clockTimeOf?: (snapshotTime: string) => string
}): MapReplay | null {
  const [isOpen, setIsOpen] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [index, setIndex] = useState(0)
  // 속도 배율은 이 브라우저에만 남긴다(하루·기간처럼, 2026-12-23 사용자 결정). 알 수 없는 값이면 1배로 본다.
  const [storedSpeed, setSpeed] = useLocalPersistedState<ReplaySpeed>('mapReplay.speed', 1)
  const speed: ReplaySpeed = Object.hasOwn(NEXT_SPEED, storedSpeed) ? storedSpeed : 1
  const [loadedCount, setLoadedCount] = useState(0)
  const available = times !== null && times.length > 0
  // 다른 날짜를 고르면(목록의 첫 시각이 바뀌면) 재생을 닫는다. 오늘은 장중에 목록 끝만 늘어나므로 그대로 둔다.
  const day = available ? times[0] : null
  const [openedDay, setOpenedDay] = useState(day)
  if (openedDay !== day) {
    setOpenedDay(day)
    setIsOpen(false)
    setIsPlaying(false)
  }
  const open = isOpen && available
  useHoldReload(open)
  const last = available ? times.length - 1 : 0
  const shownIndex = Math.min(index, last)

  // 열면 처음부터 차례로 미리 받는다. 닫거나 날짜가 바뀌면 남은 요청은 보내지 않는다.
  const fetchers = useRef({ isFrameReady, prefetchFrame })
  const givenUp = useRef(new Set<string>())
  useEffect(() => { fetchers.current = { isFrameReady, prefetchFrame } })
  useEffect(() => {
    if (!open || !times) return
    let cancelled = false
    let next = 0
    let loaded = 0
    // 막대를 열 때마다 받은 수를 처음부터 센다.
    setLoadedCount(0)
    givenUp.current = new Set()
    let nextStartAt = 0
    // 일꾼 여럿이 같은 시작 간격을 나눠 쓴다.
    const takeStartSlot = async () => {
      const now = Date.now()
      const startAt = Math.max(now, nextStartAt)
      nextStartAt = startAt + PREFETCH_START_GAP_MS
      if (startAt > now) await wait(startAt - now)
    }
    const fetchFrame = async (time: string) => {
      for (let attempt = 0; !cancelled; attempt++) {
        if (fetchers.current.isFrameReady(time)) return
        await takeStartSlot()
        if (cancelled) return
        await fetchers.current.prefetchFrame(time).catch(() => undefined)
        // prefetchQuery는 실패를 삼키므로, 받았는지는 저장소로 확인한다.
        if (fetchers.current.isFrameReady(time)) return
        if (attempt >= PREFETCH_RETRY_DELAYS_MS.length) {
          givenUp.current.add(time)
          return
        }
        await wait(PREFETCH_RETRY_DELAYS_MS[attempt])
      }
    }
    const worker = async () => {
      while (!cancelled && next < times.length) {
        const time = times[next++]
        await fetchFrame(time)
        if (cancelled) return
        loaded += 1
        setLoadedCount(loaded)
      }
    }
    for (let i = 0; i < PREFETCH_CONCURRENCY; i++) void worker()
    return () => { cancelled = true }
  }, [open, times])

  // 재생 중에는 한 칸씩 넘긴다. 다음 칸을 아직 받는 중이면 그 자리에서 기다린다.
  useEffect(() => {
    if (!open || !isPlaying || !times) return
    const timer = window.setInterval(() => {
      setIndex(current => {
        const nextIndex = Math.min(current, times.length - 1) + 1
        if (nextIndex >= times.length) {
          setIsPlaying(false)
          return current
        }
        return fetchers.current.isFrameReady(times[nextIndex]) || givenUp.current.has(times[nextIndex]) ? nextIndex : current
      })
    }, STEP_MS / speed)
    return () => window.clearInterval(timer)
  }, [open, isPlaying, speed, times])

  if (!available) return null
  return {
    times,
    isOpen: open,
    toggleOpen: () => {
      if (open) {
        setIsOpen(false)
        setIsPlaying(false)
        return
      }
      setIndex(0)
      setIsOpen(true)
      setIsPlaying(true)
    },
    isPlaying: open && isPlaying,
    togglePlay: () => {
      if (isPlaying) {
        setIsPlaying(false)
        return
      }
      // 끝에서 다시 누르면 처음부터 돌린다.
      if (shownIndex >= last) setIndex(0)
      setIsPlaying(true)
    },
    index: shownIndex,
    seek: nextIndex => setIndex(Math.max(0, Math.min(last, nextIndex))),
    speed,
    cycleSpeed: () => setSpeed(NEXT_SPEED[speed]),
    loadedCount: Math.min(loadedCount, times.length),
    snapshotTime: open ? times[shownIndex] : null,
    shownTime: clockTimeOf ? clockTimeOf(times[shownIndex]) : times[shownIndex],
    lastShownTime: clockTimeOf ? clockTimeOf(times[last]) : times[last],
    slotCount: Math.max(slotCount, times.length),
    stepMs: STEP_MS / speed,
  }
}
