import type { MarketId } from '@/markets/marketContract'
import { isJapanMarketClosed } from './japanMarketCalendar.ts'

// COMPARE에서 기준 날짜에 쉰 국가를 가린다(2026-12-26 사용자 결정). 쉰 국가에 앞선 거래일 값을 넣으면 그날 값으로 잘못 읽히고 칸의 시간 순서도 깨진다.
// 한국은 서버 거래 일정, 일본은 휴장일 목록으로 바로 안다. 그 밖에는 그날 장이 끝나고도 시세가 하나도 없으면 쉰 날이다.
// 장이 끝나기 전에는 쉬는지 아직 시세가 안 온 것인지 구분할 수 없어 휴장이라고 하지 않는다.
const DAY_END: Record<MarketId, { timeZone: string; clock: string }> = {
  KOREA: { timeZone: 'Asia/Seoul', clock: '16:30' },
  JAPAN: { timeZone: 'Asia/Tokyo', clock: '16:30' },
  TAIWAN: { timeZone: 'Asia/Taipei', clock: '14:30' },
  USA: { timeZone: 'America/New_York', clock: '17:00' },
}

const localTime = (now: Date, timeZone: string) => now.toLocaleString('sv-SE', { timeZone }).replace(' ', 'T').slice(0, 16)

export function isClosedOn({ market, date, hasQuotes, isKoreaHoliday, now }: {
  market: MarketId
  // 기준 날짜(yyyy-MM-dd).
  date: string
  // 그 국가에 이 날짜의 시세가 있는가.
  hasQuotes: boolean
  isKoreaHoliday: boolean
  now: Date
}): boolean {
  if (hasQuotes) return false
  if (market === 'KOREA' && isKoreaHoliday) return true
  if (market === 'JAPAN' && isJapanMarketClosed(date)) return true
  const { timeZone, clock } = DAY_END[market]
  return localTime(now, timeZone) >= `${date}T${clock}`
}
