import { useMemo } from 'react'
import { SNAPSHOT_MARKETS } from '@/markets/snapshotMarkets'
import { useListedStocks } from '@/markets/useMarketQuotes'
import { type SnapshotMarket } from '@/utils/markets'

// 시장에 든 종목. 번들에 든 시장은 그대로, 아니면 서버에서 받는다. 모든 화면이 이 목록을 쓴다.
export function useMarketStocks(market: SnapshotMarket) {
  const { bundledStocks } = SNAPSHOT_MARKETS[market]
  const listed = useListedStocks(market, bundledStocks === null)
  const listedStocks = listed.data
  // 박스 이름은 한글 종목명을 쓰고, 한글 이름이 없으면 종목 코드로 대신한다.
  const stocks = useMemo(() => bundledStocks ?? listedStocks?.map(stock => ({ code: stock.symbol, name: stock.symbol, isAdr: stock.adr === true })), [bundledStocks, listedStocks])
  const codes = useMemo(() => (stocks ?? []).map(stock => stock.code), [stocks])
  // 서버 종목 목록의 이름(대만은 영문명) — STOCK 표의 종목명 (영어) 칸.
  const listedNameByCode = useMemo(() => new Map((listedStocks ?? []).map(stock => [stock.symbol, stock.name])), [listedStocks])
  // 장외(코스닥 격) 종목 — STOCK 표에서 종목명을 한국의 코스닥처럼 강조색으로 쓴다.
  const otcCodes = useMemo(() => new Set((listedStocks ?? []).filter(stock => stock.listing === 'TPEX').map(stock => stock.symbol)), [listedStocks])
  // 미국 예탁증서(ADR) 종목 — STOCK 표와 MAP 종목 창에서 이름 뒤에 표시를 붙인다.
  const adrCodes = useMemo(() => new Set((listedStocks ?? []).filter(stock => stock.adr === true).map(stock => stock.symbol)), [listedStocks])
  return {
    stocks,
    codes,
    otcCodes,
    adrCodes,
    listedNameByCode,
    isLoading: listed.isLoading,
    isError: listed.isError,
    isFetching: listed.isFetching,
    refetch: () => (bundledStocks === null ? listed.refetch() : Promise.resolve()),
  }
}
