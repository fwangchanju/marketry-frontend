import type { HeatmapSectorNode } from '@/types/api'
import { findStockSectorPath } from '@/utils/stockSectorPath'
import { useOpenStockChart } from '@/utils/chartRoute'
import type { RouteMarket } from '@/utils/mobileMarketRoutes'

// 지도 페이지(네 국가)가 같이 쓰는 차트 열기 — 종목이 속한 분류를 찾아 넘긴다. PC는 종목 박스를 한 번 누르거나 우클릭 팝업의 아이콘으로 연다(2027-01-01 사용자 결정).
// 차트는 지도 안이 아니라 종목 차트 화면(CHART)으로 이동해서 연다(2026-11-27 사용자 결정). 돌아오면 지도는 업종 단계·기간 선택을 유지한다.
export function useMapStockChart({ sectorNodes, market, marketLabel }: {
  // 종목이 속한 분류를 찾을 트리.
  sectorNodes: readonly HeatmapSectorNode[]
  market: RouteMarket
  marketLabel: string
}) {
  const openChartPage = useOpenStockChart()
  return (stock: { code: string; name: string }) => openChartPage(market, stock, { sectorPath: findStockSectorPath(sectorNodes, stock.code) ?? [], marketLabel })
}
