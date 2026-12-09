// 지수의 날짜별 종가로 등락률을 구한다. 모든 시장의 지수 막대가 같은 식을 쓴다.
export type IndexClose = { date: string; close: number }

const DAY_MS = 24 * 60 * 60 * 1000

// 'YYYY-MM-DD'에서 일수를 더하거나 뺀 날짜. 시간대와 상관없이 달력 날짜만 계산한다.
export function shiftDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

// 기준 종가부터 끝 종가까지의 등락률(%). 기준이 없거나 0 이하면 null이다.
export function closeChangeRate(base: number | null | undefined, end: number | null | undefined): number | null {
  if (base == null || end == null || base <= 0) return null
  return (end / base - 1) * 100
}

// 시작일 바로 앞 거래일의 종가를 기준으로 종료일 종가까지의 등락률(%)을 구한다. 하루 보기는 시작일과 종료일이 같다.
// 바로 앞 거래일(tradingDays)의 종가가 빠져 있으면 더 앞 날짜로 대신하지 않는다. 이틀 치가 하루 등락률처럼 보이기 때문이다(2026-11-24 S&P 500).
// 기준 종가나 종료일 종가가 없으면 null이다. 값이 없는 날을 0으로 그리면 틀린 막대가 되므로 막대를 만들지 않는다.
export function indexChangeRate(closes: readonly IndexClose[], tradingDays: readonly string[], startDate: string, endDate: string): number | null {
  let baseDate: string | null = null
  for (const day of tradingDays) {
    if (day < startDate && (baseDate === null || day > baseDate)) baseDate = day
  }
  const closeOn = (date: string | null) => closes.find(entry => entry.date === date)?.close
  return closeChangeRate(closeOn(baseDate), closeOn(endDate))
}

// 그래프가 지수 막대를 그릴 구간. 기간 보기는 시작일~종료일, 지난 날짜 보기는 그날 하루다.
// 오늘(실시간) 화면은 종가가 아직 저장되지 않아 null이다. 장중 지수 등락률은 따로 저장하게 되면 그때 넣는다.
export function indexRange(rangeStart: string | null, snapshotTime: string | null, liveSnapshotTime: string | null): { startDate: string; endDate: string } | null {
  if (snapshotTime === null) return null
  const endDate = snapshotTime.slice(0, 10)
  if (rangeStart !== null) return { startDate: rangeStart.slice(0, 10), endDate }
  if (liveSnapshotTime !== null && liveSnapshotTime.slice(0, 10) === endDate) return null
  return { startDate: endDate, endDate }
}

// 장중 지수의 한 시점 값. 서버가 5분마다 저장한 닛케이 등락률(전일 종가 대비 %)이다.
export type IntradayIndexQuote = { snapshotTime: string; changeRate: number }

// 시각(분 단위)이 같은 장중 지수의 등락률. 그 시각의 값이 없으면 null이다.
export function intradayRateAt(quotes: readonly IntradayIndexQuote[] | undefined, time: string | null): number | null {
  if (!quotes || time === null) return null
  const found = quotes.find(quote => quote.snapshotTime.slice(0, 16) === time.slice(0, 16))
  return found ? found.changeRate : null
}

// 지수 막대를 빼야 하는 보기(세 시장 공통 규칙, 2026-12-09 사용자 결정). 빼야 하면 그 이유, 아니면 null이다.
// - 프리마켓: 지수는 정규장에만 움직인다. 이때 받는 지수 값은 미국은 전날 등락률, 한국은 0이라 업종 막대(전일 종가 → 지금)와 기준이 다르다.
// - 애프터 별도(그날 종가 → 지금): 지수에는 같은 기준 값이 없다.
// 정규장·애프터 합산·종가 보기는 지수를 정규장 등락률로 보인다.
export const INDEX_HIDDEN_PREMARKET = '프리마켓에는 지수가 움직이지 않아 막대를 빼고 보입니다.'
export const INDEX_HIDDEN_AFTER_HOURS_ONLY = '애프터 별도 기준에는 같은 기준의 지수 값이 없습니다.'
export function indexHiddenReason({ isPremarket, isAfterHoursOnly }: { isPremarket: boolean; isAfterHoursOnly: boolean }): string | null {
  if (isAfterHoursOnly) return INDEX_HIDDEN_AFTER_HOURS_ONLY
  if (isPremarket) return INDEX_HIDDEN_PREMARKET
  return null
}

// 그래프의 지수 막대 값. 지금 보기는 장중 값이 있으면 그것을, 없으면 종가 기준 값(dailyRate)을 쓴다.
// "N분 전 대비"는 지금과 N분 전의 장중 값이 모두 있을 때만 그 차이를 쓴다. 한쪽이라도 없으면 막대를 만들지 않는다.
export function graphIndexValue({ showDelta, nowRate, beforeRate, dailyRate }: { showDelta: boolean; nowRate: number | null; beforeRate: number | null; dailyRate: number | null }): number | null {
  if (showDelta) return nowRate !== null && beforeRate !== null ? nowRate - beforeRate : null
  return nowRate ?? dailyRate
}
