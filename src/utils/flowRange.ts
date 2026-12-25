import type { MarketId } from '@/markets/marketContract'
import { flowSlotLabels } from './flowCursor.ts'
import { hasSnapshotReplay, snapshotCloseTime } from './replayTimes.ts'

export interface FlowRange {
  times: string[]
  slotCount: number
  labels: string[]
  // 오른쪽 끝 칸의 시각. 장중이거나 일찍 끝난 날에도 원래 끝나는 시각이라, 선이 어디서 멈췄는지 알 수 있다(2026-12-26 사용자 결정).
  endLabel: string
}

// 애프터마켓 시세를 저장하는 시장.
const AFTER_HOURS_MARKETS: readonly MarketId[] = ['KOREA', 'USA']
const STEP_MINUTES = 5
// 한국·미국 모두 애프터마켓은 그 나라 시각 20:00에 끝난다.
const AFTER_HOURS_END = 20 * 60
const AFTER_HOURS_END_LABEL = '20:00'
const regularCloseLabel = (market: MarketId) => (hasSnapshotReplay(market) ? snapshotCloseTime(market) : '15:30')
const minutesOf = (time: string) => Number(time.slice(11, 13)) * 60 + Number(time.slice(14, 16))
const timeAt = (day: string, minutes: number) => `${day}T${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}:00`

// GRAPH 선이 그릴 시각. 툴바의 시각을 따른다(2026-12-24 사용자 결정): 합산으로 애프터마켓을 보면 그 시각까지, 종가·지난 날짜·장중과 애프터마켓이 없는 시장(일본)은 정규장이다.
// 전체 칸은 애프터마켓이 끝나는 20:00까지로 잡아, 애프터마켓이 진행되는 동안 오른쪽을 비워 둔다.
export function graphFlowRange(replay: { times: string[]; slotCount: number; lastShownTime: string } | null, shownTime: string | null, market: MarketId): FlowRange | null {
  const last = replay?.times.at(-1)
  if (!replay || last === undefined) return null
  const labels = flowSlotLabels(replay)
  const isAfterHours = AFTER_HOURS_MARKETS.includes(market) && shownTime !== null && replay.times.length >= replay.slotCount && shownTime.slice(0, 10) === last.slice(0, 10) && shownTime > last
  if (!isAfterHours) return { times: replay.times, slotCount: replay.slotCount, labels, endLabel: regularCloseLabel(market) }
  const extra: string[] = []
  for (let minutes = minutesOf(last) + STEP_MINUTES; minutes <= Math.min(minutesOf(shownTime), AFTER_HOURS_END); minutes += STEP_MINUTES) extra.push(timeAt(last.slice(0, 10), minutes))
  return {
    times: [...replay.times, ...extra],
    slotCount: replay.times.length + Math.floor((AFTER_HOURS_END - minutesOf(last)) / STEP_MINUTES),
    labels: [...labels, ...extra.map(time => time.slice(11, 16))],
    endLabel: AFTER_HOURS_END_LABEL,
  }
}
