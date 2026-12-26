import type { MarketId } from '@/markets/marketContract'
import { flowSlotLabels } from './flowCursor.ts'
import { isUsaEarlyAfterHours, isUsaEarlyCloseDay, usaShownTime, USA_EARLY_AFTER_HOURS_END, USA_EARLY_CLOSE } from './usaEarlyClose.ts'
import { hasSnapshotReplay, snapshotCloseTime } from './replayTimes.ts'

export interface FlowRange {
  times: string[]
  slotCount: number
  labels: string[]
  // 오른쪽 끝 칸의 시각. 장중이거나 일찍 끝난 날에도 원래 끝나는 시각이라(미국 조기 폐장일은 그날 시간표의 13:00·17:00), 선이 어디서 멈췄는지 알 수 있다(2026-12-26 사용자 결정).
  endLabel: string
}

// 애프터마켓 시세를 저장하는 시장.
const AFTER_HOURS_MARKETS: readonly MarketId[] = ['KOREA', 'USA']
const STEP_MINUTES = 5
// 한국·미국 모두 애프터마켓은 그 나라 시각 20:00에 끝난다.
const AFTER_HOURS_END = 20 * 60
const AFTER_HOURS_END_LABEL = '20:00'
const minutesOf = (time: string) => Number(time.slice(11, 13)) * 60 + Number(time.slice(14, 16))
const clockAt = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
// 정규장이 끝나는 시각. 한국은 지연 개장일이 있어 첫 칸과 하루 전체 칸 수로 센다.
const regularCloseLabel = (market: MarketId, times: readonly string[], slotCount: number) => (hasSnapshotReplay(market) ? snapshotCloseTime(market) : clockAt(minutesOf(times[0]) + (slotCount - 1) * STEP_MINUTES))
const timeAt = (day: string, minutes: number) => `${day}T${clockAt(minutes)}:00`

// 미국 조기 폐장일의 애프터마켓(13:05~17:00). 16:00 줄은 종가라 애프터마켓 칸에서 뺀다.
function earlyCloseAfterHoursRange(times: string[], labels: string[], last: string, shownTime: string): FlowRange {
  const slots: string[] = []
  for (let minutes = minutesOf(usaShownTime(last)) + STEP_MINUTES; minutes <= minutesOf(`${last.slice(0, 11)}${USA_EARLY_AFTER_HOURS_END}`); minutes += STEP_MINUTES) slots.push(timeAt(last.slice(0, 10), minutes))
  const afterHours = slots.filter(isUsaEarlyAfterHours)
  const extra = afterHours.filter(time => time.slice(0, 16) <= shownTime.slice(0, 16))
  return { times: [...times, ...extra], slotCount: times.length + afterHours.length, labels: [...labels, ...extra.map(time => time.slice(11, 16))], endLabel: USA_EARLY_AFTER_HOURS_END }
}

// GRAPH 선이 그릴 시각. 툴바의 시각을 따른다(2026-12-24 사용자 결정): 합산으로 애프터마켓을 보면 그 시각까지, 종가·지난 날짜·장중과 애프터마켓이 없는 시장(일본)은 정규장이다.
// 전체 칸은 애프터마켓이 끝나는 20:00까지로 잡아, 애프터마켓이 진행되는 동안 오른쪽을 비워 둔다.
export function graphFlowRange(replay: { times: string[]; slotCount: number; lastShownTime: string } | null, shownTime: string | null, market: MarketId): FlowRange | null {
  const last = replay?.times.at(-1)
  if (!replay || last === undefined) return null
  const labels = flowSlotLabels(replay)
  const isEarlyClose = market === 'USA' && isUsaEarlyCloseDay(last)
  const isAfterHours = AFTER_HOURS_MARKETS.includes(market) && shownTime !== null && replay.times.length >= replay.slotCount && shownTime.slice(0, 10) === last.slice(0, 10) && (shownTime > last || (isEarlyClose && isUsaEarlyAfterHours(shownTime)))
  if (!isAfterHours) return { times: replay.times, slotCount: replay.slotCount, labels, endLabel: isEarlyClose ? USA_EARLY_CLOSE : regularCloseLabel(market, replay.times, replay.slotCount) }
  if (isEarlyClose) return earlyCloseAfterHoursRange(replay.times, labels, last, shownTime)
  const extra: string[] = []
  for (let minutes = minutesOf(last) + STEP_MINUTES; minutes <= Math.min(minutesOf(shownTime), AFTER_HOURS_END); minutes += STEP_MINUTES) extra.push(timeAt(last.slice(0, 10), minutes))
  return {
    times: [...replay.times, ...extra],
    slotCount: replay.times.length + Math.floor((AFTER_HOURS_END - minutesOf(last)) / STEP_MINUTES),
    labels: [...labels, ...extra.map(time => time.slice(11, 16))],
    endLabel: AFTER_HOURS_END_LABEL,
  }
}
