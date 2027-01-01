import { useCallback, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import ChartGroupList from '@/components/ChartGroupList'
import ChartStockSearchBar from '@/components/ChartStockSearchBar'
import MapStockChart from '@/components/MapStockChart'
import MapStockSearch, { MapStockSearchMobileButton } from '@/components/MapStockSearch'
import MobileMapStockChart from '@/components/MobileMapStockChart'
import PcPageFrame from '@/components/PcPageFrame'
import ToolbarModeText from '@/components/ToolbarModeText'
import ToolbarSearchSlot from '@/components/ToolbarSearchSlot'
import { useIsNarrowScreen } from '@/hooks/useIsNarrowScreen'
import { useTaxonomySelection } from '@/hooks/useTaxonomySelection'
import MarketryChartTree from '@/markets/MarketryChartTree'
import { CHART_INFO_PANEL, CHART_MARKETS, chartMarketMenu, chartRoute, defaultMapPath, type ChartRouteState } from '@/utils/chartRoute'
import { findStockInTree, type ChartStock } from '@/utils/chartTreeLookup'
import type { HeatmapSectorNode } from '@/types/api'
import { MOBILE_MARKET_BADGE, type RouteMarket } from '@/utils/mobileMarketRoutes'

// 종목 차트 화면(CHART, /chart/시장/종목코드) — 지도 안에 띄우던 차트를 독립 화면으로 옮겼다(2026-11-27 사용자 결정).
// PC는 다른 화면과 같은 상단·메뉴·툴바 틀 안에, MOBILE은 CHART 제목의 전체 화면으로 그린다. 차트 그림과 경로 줄은 예전 지도 차트와 같다.
// 닫기·뒤로가기는 들어온 화면으로 돌아가고(지도는 업종 단계·기간 선택을 유지), 경로 이름을 누르면 그 업종의 지도로 간다.
export default function StockChartPage() {
  const { market: marketParam, code } = useParams()
  const location = useLocation()
  const market = CHART_MARKETS.find(item => item === marketParam) as RouteMarket | undefined
  if (!market || !code) return <Navigate to="/" replace />
  const state = (location.state ?? {}) as ChartRouteState
  // 사이트 안에서 열면 이름·경로를 넘겨받는다. 주소로 바로 들어오면(공유·직접 입력) 그 나라 MARKETRY 분류에서 찾아 채우고,
  // 찾는 동안에는 종목 코드와 빈 경로로 먼저 그린다. 같은 분류 트리를 종목 검색 창도 쓴다.
  return (
    <MarketryChartTree market={market}>
      {tree => {
        const found = state.sectorPath === undefined && tree.nodes ? findStockInTree(tree.nodes, code) : null
        const name = found?.name ?? state.stockName ?? code
        return <StockChartView market={market} code={code} name={name} sectorPath={found?.sectorPath ?? state.sectorPath ?? []} isMarketryPath={found !== null || state.isMarketryPath === true} treeNodes={tree.nodes} isTreeError={tree.isError} />
      }}
    </MarketryChartTree>
  )
}

function StockChartView({ market, code, name, sectorPath, isMarketryPath, treeNodes, isTreeError }: { market: RouteMarket; code: string; name: string; sectorPath: string[]; isMarketryPath: boolean; treeNodes: readonly HeatmapSectorNode[] | undefined; isTreeError: boolean }) {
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
  const [mode, setMode] = useTaxonomySelection()
  const goToSector = (name: string) => {
    // MARKETRY 경로의 그룹은 거래소·내 기준 지도에 없거나 이름만 같을 수 있어, 지도를 MARKETRY로 바꿔서 연다(2026-12-31 사용자 결정).
    if (isMarketryPath && mode !== 'MARKETRY') setMode('MARKETRY')
    navigate(`${mapPath}?sector=${encodeURIComponent(name)}`)
  }
  // 차트 부품은 "닫은 뒤 할 일"을 넘기는 방식이라, 할 일이 있으면 그 이동만 하고 없으면 닫는다.
  const closeChart = (afterClose?: () => void) => (afterClose ? afterClose() : close())

  // 종목 검색 — PC는 툴바의 검색창 아래로 목록이 열리고(2026-12-25 사용자 결정), MOBILE은 MAP과 같은 돋보기와 창을 쓴다. 고르면 그 종목 차트로 가고, 경로 줄은 그 나라 MARKETRY 분류의 경로다.
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const searchButtonRef = useRef<HTMLButtonElement>(null)
  const closeSearch = useCallback(() => setIsSearchOpen(false), [])
  const searchButtonProps = { isOpen: isSearchOpen, disabled: !treeNodes?.length, onToggle: () => setIsSearchOpen(open => !open), buttonRef: searchButtonRef }
  const goToStock = (row: ChartStock, options?: { replace: boolean }) => {
    const nextState: ChartRouteState = { stockName: row.name, sectorPath: row.sectorPath, marketLabel, mapPath, isMarketryPath: true }
    navigate(chartRoute(market, row.code), { state: nextState, ...options })
  }
  // 설정창 목록에서 고른 종목은 방문 기록을 쌓지 않아, 여러 종목을 넘겨 봐도 뒤로가기 한 번에 들어온 화면으로 간다.
  // 주소로 바로 들어온 첫 화면만은 한 칸 쌓는다 — 바꿔 버리면 뒤로가기·Esc가 사이트 밖으로 나간다.
  const goToGroupStock = (stock: ChartStock) => goToStock(stock, { replace: location.key !== 'default' })
  // 설정창 목록의 단계. 처음은 중분류다 — 소분류는 종목이 두세 개뿐인 그룹이 있다(2027-01-01 사용자 결정).
  const [groupLevel, setGroupLevel] = useState(1)
  const mobileSearchNode = isSearchOpen && treeNodes && (
    <MapStockSearch
      nodes={treeNodes}
      isMobile
      onSelect={row => {
        closeSearch()
        goToStock(row)
      }}
      onClose={closeSearch}
      triggerRef={searchButtonRef}
    />
  )

  if (isNarrow) {
    return (
      <>
      <MobileMapStockChart
        topAction={<MapStockSearchMobileButton {...searchButtonProps} />}
        chartStock={chartStock}
        marketLabel={marketLabel}
        market={market}
        closeChart={closeChart}
        onGoToRoot={goToRoot}
        onEnterSector={goToSector}
      />
      {mobileSearchNode}
      </>
    )
  }
  return (
    <PcPageFrame
      toolbar={
        // 검색창은 배지 바로 오른쪽에 늘 펼쳐 둔다 — SECTOR·STOCK·회원 관리와 같은 자리다(2026-12-25 사용자 결정, 12/23의 오른쪽 끝 돋보기를 바꿈).
        <>
          <ToolbarModeText label={marketLabel} showChevron menu={chartMarketMenu(market)} />
          <ToolbarSearchSlot><ChartStockSearchBar nodes={treeNodes} onSelect={row => goToStock(row)} /></ToolbarSearchSlot>
        </>
      }
      infoPanel={{ ...CHART_INFO_PANEL, content: <ChartGroupList nodes={treeNodes} isError={isTreeError} code={code} level={groupLevel} onLevelChange={setGroupLevel} onSelect={goToGroupStock} /> }}
    >
      <MapStockChart
        chartStock={chartStock}
        marketLabel={marketLabel}
        market={market}
        closeChart={closeChart}
        onGoToRoot={goToRoot}
        onEnterSector={goToSector}
        highlightedDepth={isMarketryPath && sectorPath.length > 0 ? Math.min(groupLevel, sectorPath.length - 1) : undefined}
      />
    </PcPageFrame>
  )
}
