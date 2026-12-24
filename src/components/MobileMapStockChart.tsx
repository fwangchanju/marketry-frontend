import type { ReactNode } from 'react'
import MapStockChart from '@/components/MapStockChart'
import MobileFramePathBar from '@/components/MobileFramePathBar'
import MobileTopBar from '@/components/MobileTopBar'
import type { ChartStock } from '@/utils/chartTreeLookup'
import { mobileFrameTop } from '@/utils/mobileFrameLayout'
import { SUMMARY_CAPTURE_FRAME_WIDTH } from '@/utils/screenshotToPreview'

// MOBILE 종목 차트 화면(CHART, /chart/시장/종목코드)의 전체 화면 틀. 810px 판을 축소한 지도 자리에 그리면 글자가 너무 작아지므로
// 화면 전체를 쓴다. PC 차트와 같은 MapStockChart(경로 줄·일봉 차트)를 쓰고, 뒤로가기로 들어온 화면에, 경로 이름으로 그 업종의 지도로 간다.
// 층은 종목 검색 창(MOBILE 팝업 71·72)보다 아래에 둔다.
// 그룹 지도 판의 바깥 여백과 같은 값.
const CHART_FRAME_PADDING = 4

export default function MobileMapStockChart({
  topAction,
  chartStock,
  marketLabel,
  levelLabels,
  market,
  closeChart,
  onGoToRoot,
  onEnterSector,
}: {
  // 상단 줄 오른쪽 아이콘(종목 검색).
  topAction?: ReactNode
  chartStock: ChartStock
  marketLabel: string
  levelLabels: readonly string[]
  market: 'korea' | 'japan' | 'usa' | 'taiwan'
  closeChart: (afterClose?: () => void) => void
  onGoToRoot: () => void
  onEnterSector: (sectorName: string) => void
}) {
  return (
    <div role="region" aria-label="종목 차트" data-mobile-stock-chart className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-ui-background">
      {/* 상단 줄 오른쪽 닫기(X) 아이콘은 뺐다 — 나갈 때는 뒤로가기·경로 이름·로고를 쓴다(2026-12-09 사용자 결정). */}
      <MobileTopBar title="CHART" right={topAction} />
      <MapStockChart
        chartStock={chartStock}
        marketLabel={marketLabel}
        levelLabels={levelLabels}
        market={market}
        closeChart={closeChart}
        onGoToRoot={onGoToRoot}
        onEnterSector={onEnterSector}
        // 경로 줄은 그룹 지도·그래프와 같은 MOBILE 경로 줄로 그린다 — 그룹 지도 판(바깥 여백 4px, 안쪽 p-1)을 화면 폭에 맞춰 줄인 것과 같은 틀이고,
        // 위쪽 여백도 지도 판과 같게 둬서 화면 높이가 달라도 경로 줄이 같은 높이에 온다(2026-12-09 사용자 결정).
        renderPath={crumbs => (
          <div className="shrink-0" style={{ paddingTop: `${mobileFrameTop()}px` }}>
            <div style={{ zoom: window.innerWidth / SUMMARY_CAPTURE_FRAME_WIDTH, width: `${SUMMARY_CAPTURE_FRAME_WIDTH}px`, padding: `${CHART_FRAME_PADDING}px ${CHART_FRAME_PADDING}px 0`, boxSizing: 'border-box' }}>
              <div className="px-1 pt-1">
                <MobileFramePathBar crumbs={crumbs} framePadding={CHART_FRAME_PADDING} ariaLabel="종목 차트 경로" />
              </div>
            </div>
          </div>
        )}
      />
    </div>
  )
}
