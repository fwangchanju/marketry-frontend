import { useMemo } from 'react'
import type { MarketScreenData } from '@/markets/marketContract'
import { SNAPSHOT_MARKETS } from '@/markets/snapshotMarkets'
import { useMarketIndexCloses, useMarketIndexQuotes } from '@/markets/useMarketQuotes'
import { graphIndexValue, indexChangeRate, indexRange, intradayRateAt, shiftDate } from '@/utils/indexChange'
import type { SnapshotMarket } from '@/utils/markets'

const INDEX_LOOKBACK_DAYS = 14

// 해외 시장의 지수 막대. useSnapshotMarketSummary가 불러 GRAPH·MAP·COMPARE·MOBILE에 같은 값을 준다.
export function useSnapshotMarketIndex(market: SnapshotMarket, snapshotTime: string | null, liveSnapshotTime: string | null, rangeStart: string | null, snapshotTimes: readonly string[] | undefined) {
  const { key, name, exchangeCloseClock } = SNAPSHOT_MARKETS[market].index
  const day = snapshotTime?.slice(0, 10) ?? null
  // 하루에 시세가 여러 개인 시장은 오늘 화면이 아직 종가 전이면 구간이 없다(indexRange). 그래도 그날 16:00 종가 줄처럼 장중 지수 값이 없는 시각은 종가 기준 값으로 대신하도록 그날 하루 구간을 둔다.
  const dayOnly = day === null ? null : { startDate: rangeStart?.slice(0, 10) ?? day, endDate: day }
  const span = indexRange(rangeStart, snapshotTime, liveSnapshotTime) ?? (rangeStart === null ? dayOnly : null)
  const tradingDays = useMemo(() => snapshotTimes?.map(time => time.slice(0, 10)), [snapshotTimes])
  const closes = useMarketIndexCloses(market, span ? shiftDate(span.startDate, -INDEX_LOOKBACK_DAYS) : null, span?.endDate ?? null)
  const intraday = useMarketIndexQuotes(market, rangeStart === null ? day : null)
  const dailyRate = span && closes.data && tradingDays ? indexChangeRate(closes.data, tradingDays, span.startDate, span.endDate) : null
  const usesExchangeClose = exchangeCloseClock !== undefined && snapshotTime?.slice(11, 16) === exchangeCloseClock && dailyRate !== null
  const value = graphIndexValue({
    showDelta: false,
    nowRate: rangeStart === null && !usesExchangeClose ? intradayRateAt(intraday.data, snapshotTime) : null,
    beforeRate: null,
    dailyRate,
  })
  // 값이 없어도 막대 자리를 이유와 함께 넘긴다(빠뜨린 것과 정말 없는 것을 구분한다).
  const indexBars = useMemo<MarketScreenData['indexBars']>(
    () => [value === null ? { key, name, value: null, reason: '이 날짜의 지수 값이 없습니다.' } : { key, name, value }],
    [key, name, value],
  )
  return {
    graphIndexItems: value === null ? [] : [{ key, name, value }],
    indexBars,
    isLoading: closes.isLoading || intraday.isLoading,
    isFetching: closes.isFetching || intraday.isFetching,
  }
}
