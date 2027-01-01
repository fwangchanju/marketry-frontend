import type { CalendarDay } from '@/markets/calendarSource'
import type { MarketId } from '@/markets/marketContract'
import { resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { isAnnouncedHoliday } from '@/utils/marketHolidays'

// PC와 MOBILE의 CALENDAR가 같이 쓰는 등락률 글자·색과 휴장 판정.

// 화면에 0.0%로 적히는 값은 부호와 색도 0으로 본다.
const roundRate = (value: number) => Number(value.toFixed(1)) || 0
export const rateText = (value: number) => `${roundRate(value) > 0 ? '+' : ''}${roundRate(value).toFixed(1)}%`
export const rateColor = (value: number, colorScale: ColorScaleConfig) => resolveHeatmapExtremeColor(roundRate(value), colorScale)

// 시세가 없는 지난 평일과 거래소가 공지한 앞으로의 휴장일.
export function isClosedDate(market: MarketId, date: string, days: ReadonlyMap<string, CalendarDay>, liveDate: string | null): boolean {
  const weekday = new Date(`${date}T00:00:00`).getDay()
  return weekday !== 0 && weekday !== 6 && !days.has(date) && liveDate !== null && (date < liveDate || isAnnouncedHoliday(market, date))
}
