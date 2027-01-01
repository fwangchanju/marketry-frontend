import type { MarketId } from '@/markets/marketContract'
import type { MarketTradingSchedule } from '@/types/api'
import { shiftDate } from './indexChange.ts'
import { KOREA_REGULAR_OPEN, koreaRegularHours } from './koreaLateOpen.ts'
import { isAnnouncedHoliday } from './marketHolidays.ts'
import { USA_EARLY_CLOSE, usaEarlyCloseReason } from './usaEarlyClose.ts'

export interface HomeEvent {
  market: MarketId
  // 한국 시각 HH:mm. 하루 내내인 일정(휴장)은 null이다.
  time: string | null
  title: string
}

export interface HomeEventDay {
  // 한국 날짜(yyyy-MM-dd).
  date: string
  label: string
  events: HomeEvent[]
}

const DAY_LABELS = ['오늘', '내일', '모레'] as const
const MARKETS: readonly MarketId[] = ['KOREA', 'JAPAN', 'TAIWAN', 'USA']

export const homeScheduleDates = (today: string) => DAY_LABELS.map((_, index) => shiftDate(today, index))

const isWeekend = (date: string) => [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay())

// 뉴욕의 날짜와 시각을 한국 시각(HH:mm)으로 바꾼다. 서머타임이면 13시간, 아니면 14시간 늦다.
function newYorkToKst(date: string, clock: string): string {
  const offset = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'longOffset' })
    .formatToParts(new Date(`${date}T17:00:00Z`)).find(part => part.type === 'timeZoneName')?.value.slice(3) ?? '-05:00'
  return new Date(Date.parse(`${date}T${clock}:00${offset}`) + 9 * 3_600_000).toISOString().slice(11, 16)
}

// HOME의 주요 일정 — 오늘부터 사흘 동안 네 국가의 휴장·조기 폐장·지연 개장. 휴장은 그 국가의 날짜로, 시각이 있는 일정은 한국 시각으로 적는다.
// 주말은 늘 쉬므로 적지 않는다. koreaSchedules는 날짜별 한국 시간표이고, 없거나 받지 못한 날은 공지된 휴장일만 본다.
export function homeSchedule(today: string, koreaSchedules: ReadonlyMap<string, MarketTradingSchedule>): HomeEventDay[] {
  return homeScheduleDates(today).map((date, index) => {
    const korea = koreaSchedules.get(date)
    const isClosed = (market: MarketId) => !isWeekend(date) && (isAnnouncedHoliday(market, date) || (market === 'KOREA' && korea?.status === 'HOLIDAY'))
    const events: HomeEvent[] = MARKETS.filter(isClosed).map(market => ({ market, time: null, title: '증시 휴장' }))
    const koreaOpen = koreaRegularHours(korea).open
    if (koreaOpen > KOREA_REGULAR_OPEN) events.push({ market: 'KOREA', time: koreaOpen, title: '증시 지연 개장' })
    // 뉴욕의 조기 폐장은 한국에서 다음 날 새벽이다.
    const usaDate = shiftDate(date, -1)
    if (usaEarlyCloseReason(usaDate)) events.push({ market: 'USA', time: newYorkToKst(usaDate, USA_EARLY_CLOSE), title: '증시 조기 폐장' })
    return { date, label: DAY_LABELS[index], events: events.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '')) }
  })
}
