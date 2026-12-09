import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import ChartStockSearch from '@/components/ChartStockSearch'
import MapStockChart from '@/components/MapStockChart'
import MobileMapStockChart from '@/components/MobileMapStockChart'
import PcPageFrame from '@/components/PcPageFrame'
import ToolbarModeText from '@/components/ToolbarModeText'
import { useIsNarrowScreen } from '@/hooks/useIsNarrowScreen'
import MarketryChartTree from '@/markets/MarketryChartTree'
import { CHART_INFO_PANEL, CHART_MARKETS, chartMarketMenu, defaultMapPath, type ChartRouteState } from '@/utils/chartRoute'
import { findStockInTree } from '@/utils/chartTreeLookup'
import type { HeatmapSectorNode } from '@/types/api'
import { MOBILE_MARKET_BADGE, type RouteMarket } from '@/utils/mobileMarketRoutes'

const LEVEL_LABELS = ['대분류', '중분류', '소분류', '세분류'] as const

// 종목 차트 화면(CHART, /chart/시장/종목코드) — 지도 안에 띄우던 차트를 독립 화면으로 옮겼다(2026-11-27 사용자 결정).
// PC는 다른 화면과 같은 상단·메뉴·툴바 틀 안에, MOBILE은 CHART 제목의 전체 화면으로 그린다. 차트 그림과 경로 줄은 예전 지도 차트와 같다.
// 닫기·뒤로가기는 들어온 화면으로 돌아가고(지도는 업종 단계·기간 선택을 유지), 경로 이름을 누르면 그 업종의 지도로 간다.
export default function StockChartPage() {
  const { market: marketParam, code } = useParams()
  const location = useLocation()
  const market = CHART_MARKETS.find(item => item === marketParam) as RouteMarket | undefined
  if (!market || !code) return <Navigate to="/summary/korea" replace />
  const state = (location.state ?? {}) as ChartRouteState
  // 사이트 안에서 열면 이름·경로를 넘겨받는다. 주소로 바로 들어오면(공유·직접 입력) 그 나라 MARKETRY 분류에서 찾아 채우고,
  // 찾는 동안에는 종목 코드와 빈 경로로 먼저 그린다. 같은 분류 트리를 PC 툴바의 종목 검색도 쓴다.
  return (
    <MarketryChartTree market={market}>
      {tree => {
        const found = state.sectorPath === undefined && tree.nodes ? findStockInTree(tree.nodes, code) : null
        const name = found?.name ?? state.stockName ?? code
        return <StockChartView market={market} code={code} name={name} sectorPath={found?.sectorPath ?? state.sectorPath ?? []} treeNodes={tree.nodes} />
      }}
    </MarketryChartTree>
  )
}

function StockChartView({ market, code, name, sectorPath, treeNodes }: { market: RouteMarket; code: string; name: string; sectorPath: string[]; treeNodes: readonly HeatmapSectorNode[] | undefined }) {
  const location = useLocation()
  const navigate = useNavigate()
  const isNarrow = useIsNarrowScreen()
  const state = (location.state ?? {}) as ChartRouteState
  const chartStock = { code, name, sectorPath }
  const marketLabel = state.marketLabel ?? MOBILE_MARKET_BADGE[market].label
  const mapPath = state.mapPath ?? defaultMapPath(market)
  // 사이트 안에서 들어왔으면 한 칸 뒤로(들어온 화면 그대로), 주소로 바로 들어왔으면 그 시장의 지도로 간다.
  const close = () => {
    if (location.key !== 'default') navigate(-1)
    else navigate(mapPath, { replace: true })
  }
  const goToRoot = () => navigate(mapPath)
  const goToSector = (name: string) => navigate(`${mapPath}?sector=${encodeURIComponent(name)}`)
  // 차트 부품은 "닫은 뒤 할 일"을 넘기는 방식이라, 할 일이 있으면 그 이동만 하고 없으면 닫는다.
  const closeChart = (afterClose?: () => void) => (afterClose ? afterClose() : close())

  if (isNarrow) {
    return (
      <MobileMapStockChart
        chartStock={chartStock}
        marketLabel={marketLabel}
        levelLabels={LEVEL_LABELS}
        market={market}
        closeChart={closeChart}
        onGoToRoot={goToRoot}
        onEnterSector={goToSector}
      />
    )
  }
  return (
    <PcPageFrame
      toolbar={
        // 배지와 검색창 사이는 STOCK 화면과 같다.
        <div className="flex h-full shrink-0 items-center gap-1">
          <ToolbarModeText page="CHART" label={marketLabel} showChevron menu={chartMarketMenu(market)} />
          <ChartStockSearch key={market} market={market} nodes={treeNodes} marketLabel={marketLabel} mapPath={mapPath} />
        </div>
      }
      infoPanel={CHART_INFO_PANEL}
    >
      <MapStockChart
        chartStock={chartStock}
        marketLabel={marketLabel}
        levelLabels={LEVEL_LABELS}
        market={market}
        closeChart={closeChart}
        onGoToRoot={goToRoot}
        onEnterSector={goToSector}
      />
    </PcPageFrame>
  )
}
