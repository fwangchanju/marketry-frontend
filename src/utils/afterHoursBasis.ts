import type { MarketQuote } from '@/markets/useMarketQuotes'

import { isUsaEarlyAfterHours } from './usaEarlyClose.ts'

// 하루에 시세가 여러 개인 스냅샷 시장(미국)의 "애프터마켓 등락률 기준"(한국의 종가·합산·별도와 같다, 2026-11-27 사용자 결정).
// 애프터마켓 시세가 최신이면 그 시각부터 다음 프리마켓 시세가 올 때까지 기준 배지를 보인다.
// 종가 줄(예: 미국 16:00)은 마감 10분 뒤부터 받아 애프터마켓 첫 시세보다 늦다. 그동안은 합산만 되고 종가·별도는 잠근다(2026-12-10 사용자 결정).

// 최신 시세가 애프터마켓이면 그날 종가 줄의 시각, 아니면 null. null이 아니면 기준 배지를 보인다.
export function afterHoursCloseTime(latest: string | null, closeClock: string | null): string | null {
  if (latest === null || closeClock === null) return null
  const close = `${latest.slice(0, 10)}T${closeClock}:00`
  // 종가 줄은 미국에만 있다. 조기 폐장일은 13:00 뒤부터 애프터마켓이다.
  return latest > close || isUsaEarlyAfterHours(latest) ? close : null
}

// 저장된 시각 목록(5분마다 확인)과 최신 시세(1분마다 확인) 중 늦은 시각.
export function latestSnapshotTime(times: readonly string[] | undefined, liveTime: string | null): string | null {
  const listed = times?.at(-1) ?? null
  if (listed === null || liveTime === null) return listed ?? liveTime
  return listed > liveTime ? listed : liveTime
}

// 별도(그날 종가 대비 현재가): 등락률의 기준을 전일 종가가 아니라 그날 종가 줄의 가격으로 바꾼다. 종가 줄에 없는 종목은 그대로 둔다.
export function applyAfterHoursBasis(latest: readonly MarketQuote[], close: readonly MarketQuote[]): MarketQuote[] {
  const closeByCode = new Map(close.map(quote => [quote.stockCode, quote]))
  return latest.map(quote => {
    const base = closeByCode.get(quote.stockCode)
    if (!base || base.currentPrice <= 0) return quote
    const changeRate = Math.round(((quote.currentPrice - base.currentPrice) / base.currentPrice) * 10000) / 100
    return { ...quote, lastPrice: base.currentPrice, changeRate }
  })
}
