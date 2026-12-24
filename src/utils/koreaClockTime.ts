import type { MarketTradingSchedule } from '../types/api'

// 한국 시계에 보일 시각. 저장된 시각(snapshotTime)과 다를 수 있다.
//
// 장이 끝난 뒤 받은 값은 그 장의 마감 시각으로 보인다(2026-12-24 사용자 결정).
// - 프리마켓: 08:50에 끝나고 08:55 저장분은 08:50과 값이 같다 → 08:50
// - 정규장: 15:30에 끝나지만 마감 가격은 15:35 저장분에야 모두 들어온다(12/23 15:30 저장분은 2,750종목 중 341종목이 달랐다) → 15:30
// 저장 시각은 바꾸지 않는다. 서버의 종가·애프터마켓 등락률·지난 시세 정리가 15:30~15:40의 마지막 저장분(15:35)을 종가로 쓴다.
// 그래서 조회·비교에는 늘 snapshotTime을 쓰고, 이 함수의 값은 화면에 보일 때만 쓴다.
// 일본은 서버가 처음부터 15:30으로 저장하므로 여기서 다루지 않는다.
const CLOSING_MINUTES = 10
const DEFAULT_PRE_MARKET_END = '08:50'
const DEFAULT_REGULAR_START = '09:00'
const DEFAULT_AFTER_HOURS_START = '15:40'

export function koreaClockTime(snapshotTime: string, afterHoursStart?: string | null, schedule?: MarketTradingSchedule): string {
  const day = snapshotTime.slice(0, 10)
  const clock = snapshotTime.slice(11, 16)
  const at = (hhmm: string) => `${day}T${hhmm}:00`
  // 수능일처럼 시간이 밀리는 날은 그날 시간표를 따른다. 시간표는 오늘 것만 있다.
  const today = schedule?.date === day && schedule.status === 'TRADING_DAY' ? schedule : undefined
  const preMarketEnd = today?.preMarket?.endTime.slice(11, 16) ?? DEFAULT_PRE_MARKET_END
  const regularStart = today?.regularMarket?.startTime.slice(11, 16) ?? DEFAULT_REGULAR_START
  if (clock >= preMarketEnd && clock < regularStart) return at(preMarketEnd)

  const dayStart = afterHoursStart?.slice(0, 10) === day ? afterHoursStart : today?.afterMarket?.startTime
  const closingEnd = dayStart?.slice(11, 16) ?? DEFAULT_AFTER_HOURS_START
  const close = minusMinutes(closingEnd, CLOSING_MINUTES)
  return clock >= close && clock < closingEnd ? at(close) : snapshotTime
}

function minusMinutes(hhmm: string, minutes: number): string {
  const total = Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5)) - minutes
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}
