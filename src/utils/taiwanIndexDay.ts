import type { IntradayIndexQuote } from './indexChange'

// COMPARE의 가권 칸에 그릴 하루. 종목은 종가만 받으므로 장중에는 지수만 오늘 값이고 그룹은 그날 종가가 들어올 때까지 비운다.
const OPEN_MINUTE = 9 * 60
const CLOSE_MINUTE = 13 * 60 + 30
const SLOT_MINUTES = 5
export const TAIWAN_INDEX_SLOT_COUNT = (CLOSE_MINUTE - OPEN_MINUTE) / SLOT_MINUTES + 1

// 칸마다의 시각(HH:mm).
export const TAIWAN_INDEX_SLOT_LABELS = Array.from({ length: TAIWAN_INDEX_SLOT_COUNT }, (_, slot) => {
  const minutes = OPEN_MINUTE + slot * SLOT_MINUTES
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
})

const slotOf = (time: string) => (Number(time.slice(11, 13)) * 60 + Number(time.slice(14, 16)) - OPEN_MINUTE) / SLOT_MINUTES

// 09:00~13:30의 5분 칸에 값을 넣는다. 못 받은 칸은 비워 두고, 마지막 값 뒤의 칸은 만들지 않는다.
export function taiwanIndexSeries(quotes: readonly IntradayIndexQuote[] | undefined): (number | null)[] | undefined {
  const series: (number | null)[] = []
  for (const quote of quotes ?? []) {
    const slot = slotOf(quote.snapshotTime)
    if (!Number.isInteger(slot) || slot < 0 || slot >= TAIWAN_INDEX_SLOT_COUNT) continue
    while (series.length <= slot) series.push(null)
    series[slot] = quote.changeRate
  }
  return series.length > 0 ? series : undefined
}

// 오늘 종가가 들어오기 전에는 오늘의 장중 값(야후)을, 들어온 뒤와 지난 날짜에는 거래소 종가 등락률을 쓴다(2026-12-24 사용자 결정).
export function taiwanIndexDay({ closeDay, closeRate, closeDayQuotes, todayQuotes }: {
  closeDay: string | null
  closeRate: number | null
  closeDayQuotes: readonly IntradayIndexQuote[] | undefined
  todayQuotes: readonly IntradayIndexQuote[] | undefined
}): { value: number | null; series: (number | null)[] | undefined } {
  const last = todayQuotes?.at(-1)
  if (last && (closeDay === null || last.snapshotTime.slice(0, 10) > closeDay)) return { value: last.changeRate, series: taiwanIndexSeries(todayQuotes) }
  return { value: closeRate, series: taiwanIndexSeries(closeDayQuotes) }
}

// 보는 날의 종가가 아직 안 들어왔는가. 그동안 앞 거래일의 그룹 등락률을 두면 다른 국가와 날짜가 벌어져 비운다(2026-12-28 사용자 결정).
// 한국·일본이 쉬고 대만만 연 날에는 기준 날짜가 앞 거래일이라 가권의 오늘 날짜도 함께 본다.
export function isTaiwanClosePending({ closeDay, baseDate, todayDate }: { closeDay: string | null; baseDate: string | null; todayDate: string | null }): boolean {
  return closeDay !== null && [baseDate, todayDate].some(date => date !== null && date > closeDay)
}

// 타이베이의 오늘 날짜(YYYY-MM-DD).
export const taipeiToday = (now = new Date()) => new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)
