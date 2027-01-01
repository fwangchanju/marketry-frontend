import { Navigate, useParams } from 'react-router-dom'
import { LoadNote, MainLoading } from '@/components/LoadState'
import PcPageFrame from '@/components/PcPageFrame'
import ToolbarModeText from '@/components/ToolbarModeText'
import { useIsNarrowScreen } from '@/hooks/useIsNarrowScreen'
import MarketryChartTree, { type ChartTree } from '@/markets/MarketryChartTree'
import { CHART_MARKETS, CHART_INFO_PANEL, chartMarketMenu, chartRoute, defaultMapPath, type ChartRouteState } from '@/utils/chartRoute'
import { findTopStock } from '@/utils/chartTreeLookup'
import { MOBILE_MARKET_BADGE, type RouteMarket } from '@/utils/mobileMarketRoutes'

// CHART 배지 목록에서 다른 나라를 고르면 오는 주소(/chart/시장). 그 나라의 시가총액 1위 종목 차트로 바로 옮긴다(2026-12-09 사용자 결정).
// 종목과 경로 줄은 그 나라 지도(MARKETRY 분류)와 같은 트리에서 찾는다. 찾지 못하면 그 나라 지도로 간다.
export default function ChartTopStockRedirect() {
  const { market: marketParam } = useParams()
  const market = CHART_MARKETS.find(item => item === marketParam) as RouteMarket | undefined
  if (!market) return <Navigate to="/" replace />
  return <MarketryChartTree market={market}>{tree => <TopRedirect market={market} tree={tree} />}</MarketryChartTree>
}

function TopRedirect({ market, tree }: { market: RouteMarket; tree: ChartTree }) {
  const isNarrow = useIsNarrowScreen()
  const label = MOBILE_MARKET_BADGE[market].label
  const top = tree.nodes ? findTopStock(tree.nodes) : undefined
  if (tree.isError || top === null) return <Navigate to={defaultMapPath(market)} replace />
  if (top) {
    const state: ChartRouteState = { stockName: top.name, sectorPath: top.sectorPath, marketLabel: label, mapPath: defaultMapPath(market), isMarketryPath: true }
    return <Navigate to={chartRoute(market, top.code)} replace state={state} />
  }
  // MOBILE 차트 화면에는 이 목록이 없지만 주소로 바로 들어올 수 있어, 그때는 틀 없이 로딩원만 그린다.
  if (isNarrow) return <MainLoading showElapsed={false} />
  return (
    <PcPageFrame toolbar={<ToolbarModeText label={label} showChevron menu={chartMarketMenu(market)} />} infoPanel={{ ...CHART_INFO_PANEL, content: <div className="flex flex-1 items-center justify-center text-sm text-ui-muted"><LoadNote state="loading" /></div> }}>
      <MainLoading />
    </PcPageFrame>
  )
}
