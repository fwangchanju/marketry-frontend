import type { MarketTradingSchedule } from '../types/api'
import type { DaySessionGuide } from './daySessionGuide'

export const KOREA_REGULAR_OPEN = '09:00'
export const KOREA_REGULAR_CLOSE = '15:30'
const clockOf = (time: string) => time.slice(11, 16)

// 그날 정규장이 열리고 닫히는 시각. 시간표를 못 받았으면 평소 시각이다. 수능일은 10:00~16:30, 새해 첫 거래일은 10:00~15:30이다.
export function koreaRegularHours(schedule: MarketTradingSchedule | undefined): { open: string; close: string } {
  const regular = schedule?.status === 'TRADING_DAY' ? schedule.regularMarket : null
  return { open: regular ? clockOf(regular.startTime) : KOREA_REGULAR_OPEN, close: regular ? clockOf(regular.endTime) : KOREA_REGULAR_CLOSE }
}

// 서버 시간표에는 사유가 없어 달로 가린다. 늦게 여는 날은 새해 첫 거래일과 11월 수능뿐이고, 그 밖의 달이면 사유를 적지 않는다.
function lateOpenTitle(date: string): string {
  const month = date.slice(5, 7)
  if (month === '01') return '지연 개장 (새해 첫 거래일)'
  return month === '11' ? '지연 개장 (수능)' : '지연 개장'
}

// 정규장이 평소보다 늦게 열리는 날의 시간표. 아니면 null이다.
export function koreaLateOpenGuide(schedule: MarketTradingSchedule | undefined): DaySessionGuide | null {
  if (!schedule || koreaRegularHours(schedule).open <= KOREA_REGULAR_OPEN) return null
  const rangeOf = (window: MarketTradingSchedule['preMarket']) => (window ? `${clockOf(window.startTime)}~${clockOf(window.endTime)}` : '없음')
  return {
    title: lateOpenTitle(schedule.date),
    guide: [
      { session: '프리마켓', range: rangeOf(schedule.preMarket) },
      { session: '정규장', range: rangeOf(schedule.regularMarket) },
      { session: '애프터마켓', range: rangeOf(schedule.afterMarket) },
    ],
  }
}
