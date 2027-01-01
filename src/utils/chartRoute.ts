import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { MarketId } from '@/markets/marketContract'
import { SNAPSHOT_MARKET_LIST } from '@/utils/markets'
import { MOBILE_MARKET_OPTIONS, type RouteMarket } from '@/utils/mobileMarketRoutes'

// 종목 차트 화면(CHART) 주소 — /chart/korea/005930, /chart/japan/7203, /chart/usa/AAPL(2026-11-27 사용자 결정).
// 지도·제외 종목 팝업 등 어디서 차트를 열든 이 화면으로 이동하고, 닫기·뒤로가기로 원래 화면에 돌아간다.
export const CHART_MARKETS: readonly RouteMarket[] = ['korea', 'japan', 'taiwan', 'usa']

// 화면 데이터의 시장(KOREA·JAPAN·USA) → 차트 주소의 시장. 공통 화면이 시장 이름으로 갈라지지 않게 여기서 바꾼다.
export const CHART_MARKET_OF: Record<MarketId, RouteMarket> = { KOREA: 'korea', JAPAN: 'japan', USA: 'usa', TAIWAN: 'taiwan' }

// CHART 배지 목록 — 다른 화면의 시장 목록과 같은 KOREA·JAPAN·USA이고, 고르면 그 나라의 시가총액 1위 종목 차트로 간다(/chart/시장이 종목을 골라 옮긴다).
export function chartMarketMenu(current: RouteMarket) {
  return [
    { label: 'KOREA', to: '/chart/korea', active: current === 'korea', indent: false, special: false },
    ...SNAPSHOT_MARKET_LIST.map(market => ({ label: market.menuLabel, to: `/chart/${market.routeSegment}`, active: current === market.routeSegment, special: false })),
  ]
}

// CHART 설정창의 머리줄과 탭. 내용은 그룹 종목 목록(ChartGroupList)이다.
export const CHART_INFO_PANEL = { title: 'Chart', tabLabel: 'CHART', icon: 'candle-chart' } as const

export function chartRoute(market: RouteMarket, stockCode: string): string {
  return `/chart/${market}/${encodeURIComponent(stockCode)}`
}

// 차트 화면으로 넘기는 값 — 주소에는 시장과 종목 코드만 있고, 이름·업종 경로·돌아갈 지도 주소는 브라우저 기록에 담는다.
// 주소만으로 들어오면(새 창·공유) 이 값이 없으므로 종목 코드를 이름 자리에, 시장 지도를 돌아갈 곳으로 쓴다.
export interface ChartRouteState {
  stockName?: string
  // 그룹 경로. 브라우저 기록에 남는 값이라 옛 이름 그대로 둔다.
  sectorPath?: string[]
  marketLabel?: string
  mapPath?: string
  // 업종 경로가 지도의 Mode와 상관없이 MARKETRY 분류인지(CALENDAR·TREND·종목 검색·시가총액 1위). 지도·그래프에서 열면 그 화면의 Mode를 따른다.
  isMarketryPath?: boolean
}

export function defaultMapPath(market: RouteMarket): string {
  return (MOBILE_MARKET_OPTIONS.find(option => option.key === market) ?? MOBILE_MARKET_OPTIONS[0]).path
}

// 차트 화면을 여는 함수. 돌아갈 지도 주소는 지금 지도 화면이면 그 주소(KOSPI 등 하위 시장 유지), 아니면 그 시장의 지도다.
export function useOpenStockChart() {
  const navigate = useNavigate()
  const location = useLocation()
  return useCallback((market: RouteMarket, stock: { code: string; name: string }, options?: { groupPath?: string[]; marketLabel?: string; isMarketryPath?: boolean }) => {
    const mapPath = location.pathname.startsWith('/map/') ? location.pathname : defaultMapPath(market)
    const state: ChartRouteState = { stockName: stock.name, sectorPath: options?.groupPath ?? [], marketLabel: options?.marketLabel, mapPath, isMarketryPath: options?.isMarketryPath }
    navigate(chartRoute(market, stock.code), { state })
  }, [navigate, location.pathname])
}
