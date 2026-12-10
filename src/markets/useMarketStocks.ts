import { useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { SNAPSHOT_MARKETS } from '@/markets/snapshotMarkets'
import { useListedStocks } from '@/markets/useMarketQuotes'
import { taiwanListingOf, type SnapshotMarket } from '@/utils/markets'

// 시장에 든 종목. 번들에 든 시장은 그대로, 아니면 서버에서 받는다. 모든 화면이 이 목록을 쓴다.
export function useMarketStocks(market: SnapshotMarket) {
  const { bundledStocks } = SNAPSHOT_MARKETS[market]
  const listed = useListedStocks(market, bundledStocks === null)
  // 대만 상장(TWSE)·장외(TPEx) 주소면 그쪽 종목만 쓴다. 다른 시장의 주소에서는 항상 null이다.
  const listing = taiwanListingOf(useLocation().pathname)?.id ?? null
  const listedStocks = useMemo(() => (listing === null ? listed.data : listed.data?.filter(stock => stock.listing === listing)), [listed.data, listing])
  // 박스 이름은 한글 종목명을 쓰고, 한글 이름이 없으면 종목 코드로 대신한다.
  const stocks = useMemo(() => bundledStocks ?? listedStocks?.map(stock => ({ code: stock.symbol, name: stock.symbol })), [bundledStocks, listedStocks])
  const codes = useMemo(() => (stocks ?? []).map(stock => stock.code), [stocks])
  // 대만의 거래소 업종 — STOCK 표의 거래소 업종 칸.
  const industryByCode = useMemo(() => new Map((listedStocks ?? []).map(stock => [stock.symbol, stock.industry ?? ''])), [listedStocks])
  // 서버 종목 목록의 이름(대만은 영문명) — STOCK 표의 종목명 (영어) 칸.
  const listedNameByCode = useMemo(() => new Map((listedStocks ?? []).map(stock => [stock.symbol, stock.name])), [listedStocks])
  // 장외(코스닥 격) 종목 — STOCK 표에서 종목명을 한국의 코스닥처럼 강조색으로 쓴다.
  const otcCodes = useMemo(() => new Set((listedStocks ?? []).filter(stock => stock.listing === 'TPEX').map(stock => stock.symbol)), [listedStocks])
  return {
    stocks,
    codes,
    otcCodes,
    industryByCode,
    listedNameByCode,
    isLoading: listed.isLoading,
    isError: listed.isError,
    isFetching: listed.isFetching,
    refetch: () => (bundledStocks === null ? listed.refetch() : Promise.resolve()),
  }
}
