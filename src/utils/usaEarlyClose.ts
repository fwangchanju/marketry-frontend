import type { IntradayIndexQuote } from '@/utils/indexChange'

// 뉴욕 증시가 13:00에 끝나는 날(조기 폐장). 추수감사절 다음 날, 12월 24일, 7월 3일이다. 애프터마켓도 당겨져 17:00에 끝난다.
// 12월 24일과 7월 3일은 월~목요일일 때만이다. 금요일이면 다음 날 공휴일을 당겨 쉬고, 주말이면 장이 없다.
// 이날도 종가는 16:00 줄에 저장되고, 13:05~15:55와 16:05~17:00 줄이 애프터마켓이다. 화면에는 종가를 13:00으로 적는다(2026-12-26 사용자 결정).
export const USA_EARLY_CLOSE = '13:00'
export const USA_EARLY_AFTER_HOURS_END = '17:00'
const CLOSE_ROW = '16:00'

export const USA_EARLY_CLOSE_GUIDE: readonly { session: string; range: string }[] = [
  { session: '정규장', range: `09:30~${USA_EARLY_CLOSE}` },
  { session: '애프터마켓', range: `${USA_EARLY_CLOSE}~${USA_EARLY_AFTER_HOURS_END}` },
]

// 조기 폐장 사유. 조기 폐장일이 아니면 null이다. date는 뉴욕 날짜(yyyy-MM-dd로 시작하면 된다).
export function usaEarlyCloseReason(date: string): string | null {
  const [year, month, day] = date.slice(0, 10).split('-').map(Number)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  // 넷째 목요일(22~28일)의 다음 날.
  if (month === 11) return weekday === 5 && day >= 23 && day <= 29 ? '추수감사절 다음 날' : null
  if (weekday < 1 || weekday > 4) return null
  if (month === 12 && day === 24) return '크리스마스 이브'
  return month === 7 && day === 3 ? '독립기념일 전날' : null
}

export const isUsaEarlyCloseDay = (date: string) => usaEarlyCloseReason(date) !== null

// 조기 폐장일의 애프터마켓 시세인지(종가 줄은 아니다).
export function isUsaEarlyAfterHours(time: string): boolean {
  const clock = time.slice(11, 16)
  return isUsaEarlyCloseDay(time) && clock > USA_EARLY_CLOSE && clock !== CLOSE_ROW
}

// 화면에 적을 시각. 조기 폐장일의 종가 줄(16:00)은 13:00으로 적는다.
export function usaShownTime(time: string): string {
  return isUsaEarlyCloseDay(time) && time.slice(11, 16) === CLOSE_ROW ? `${time.slice(0, 11)}${USA_EARLY_CLOSE}:00` : time
}

// 조기 폐장일의 정규장 시각만 남긴다. 종가 줄이 있으면 13:00 줄 대신 쓴다. 선의 끝이 등락률 숫자와 같아진다.
export function trimUsaEarlyClose(times: readonly string[]): string[] {
  const regular = times.filter(time => !isUsaEarlyAfterHours(time))
  const last = regular.at(-1)
  if (last === undefined || usaShownTime(last) === last) return regular
  return regular.filter(time => time.slice(11, 16) !== USA_EARLY_CLOSE)
}

// 조기 폐장일의 지수는 장이 끝난 뒤에도 같은 값이 이어진다. 마감 값(13:05)만 종가 줄에 두고 나머지는 뺀다.
export function trimUsaEarlyCloseIndex(quotes: readonly IntradayIndexQuote[]): IntradayIndexQuote[] {
  return quotes.flatMap(quote => {
    if (!isUsaEarlyCloseDay(quote.snapshotTime) || quote.snapshotTime.slice(11, 16) <= USA_EARLY_CLOSE) return [quote]
    return quote.snapshotTime.slice(11, 16) === '13:05' ? [{ ...quote, snapshotTime: `${quote.snapshotTime.slice(0, 11)}${CLOSE_ROW}:00` }] : []
  })
}
