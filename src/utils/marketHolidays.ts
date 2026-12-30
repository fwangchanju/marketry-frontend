import type { MarketId } from '@/markets/marketContract'
import { JAPAN_MARKET_HOLIDAYS } from './japanMarketCalendar.ts'
import { KOREAN_MARKET_ADDITIONAL_HOLIDAYS } from './koreanMarketHolidays.ts'
import { KOREAN_PUBLIC_HOLIDAY_DATES } from './koreanPublicHolidayDates.ts'

// 대만증권거래소가 공지한 2027년 휴장일(평일만). 2월 2·3일은 결제만 하고 거래가 없다. 다음 해는 발표를 확인해 추가한다.
const TAIWAN_MARKET_HOLIDAYS: ReadonlySet<string> = new Set([
  '2027-01-01', '2027-02-02', '2027-02-03', '2027-02-04', '2027-02-05', '2027-02-08', '2027-02-09', '2027-02-10',
  '2027-03-01', '2027-04-05', '2027-04-06', '2027-04-30', '2027-06-09', '2027-09-15', '2027-09-28', '2027-10-11',
  '2027-10-25', '2027-12-24', '2027-12-31',
])

// 뉴욕증권거래소가 공지한 2027년 휴장일. 다음 해는 발표를 확인해 추가한다.
const USA_MARKET_HOLIDAYS: ReadonlySet<string> = new Set([
  '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06',
  '2027-11-25', '2027-12-24',
])

const HOLIDAYS: Record<MarketId, readonly ReadonlySet<string>[]> = {
  KOREA: [KOREAN_PUBLIC_HOLIDAY_DATES, KOREAN_MARKET_ADDITIONAL_HOLIDAYS],
  JAPAN: [JAPAN_MARKET_HOLIDAYS],
  TAIWAN: [TAIWAN_MARKET_HOLIDAYS],
  USA: [USA_MARKET_HOLIDAYS],
}

// 시세가 오기 전에 미리 아는 휴장일인가. 지난 날은 시세가 있는지로 판단하므로 앞으로의 날짜에만 쓴다.
export const isAnnouncedHoliday = (market: MarketId, date: string) => HOLIDAYS[market].some(dates => dates.has(date))
