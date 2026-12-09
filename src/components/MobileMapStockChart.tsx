import MapStockChart from '@/components/MapStockChart'
import MobileFramePathBar from '@/components/MobileFramePathBar'
import MobileTopBar from '@/components/MobileTopBar'
import { CloseIcon } from '@/components/icons/AppIcons'
import type { ChartStock } from '@/hooks/useStockChart'
import { mobileFrameTop } from '@/utils/mobileFrameLayout'
import { MAP_MOBILE_CAPTURE_FRAME_HEIGHT, SUMMARY_CAPTURE_FRAME_WIDTH } from '@/utils/screenshotToPreview'

// MOBILE 종목 차트 화면(CHART, /chart/시장/종목코드)의 전체 화면 틀. 810px 판을 축소한 지도 자리에 그리면 글자가 너무 작아지므로
// 화면 전체를 쓴다. PC 차트와 같은 MapStockChart(경로 줄·일봉 차트)를 쓰고, 닫기·뒤로가기로 들어온 화면에, 경로 이름으로 그 업종의 지도로 간다.
// 업종 지도 판의 바깥 여백과 같은 값.
const CHART_FRAME_PADDING = 4

export default function MobileMapStockChart({
  chartStock,
  marketLabel,
  levelLabels,
  market,
  closeChart,
  onGoToRoot,
  onEnterSector,
}: {
  chartStock: ChartStock
  marketLabel: string
  levelLabels: readonly string[]
  market: 'korea' | 'japan' | 'usa'
  closeChart: (afterClose?: () => void) => void
  onGoToRoot: () => void
  onEnterSector: (sectorName: string) => void
}) {
  return (
    <div role="dialog" aria-modal="true" aria-label="종목 차트" data-mobile-stock-chart className="fixed inset-0 z-[100] flex flex-col overflow-hidden bg-ui-background">
      <MobileTopBar
        title="CHART"
        right={
          <button
            type="button"
            aria-label="차트 닫기"
            onClick={() => closeChart()}
            className="flex h-11 w-11 items-center justify-center border-0 bg-transparent text-ui-white"
          >
            <CloseIcon aria-hidden="true" className="h-5 w-5" />
          </button>
        }
      />
      <MapStockChart
        chartStock={chartStock}
        marketLabel={marketLabel}
        levelLabels={levelLabels}
        market={market}
        closeChart={closeChart}
        onGoToRoot={onGoToRoot}
        onEnterSector={onEnterSector}
        // 경로 줄은 업종 지도·그래프와 같은 MOBILE 경로 줄로 그린다 — 업종 지도 판(바깥 여백 4px, 안쪽 p-1)을 화면 폭에 맞춰 줄인 것과 같은 틀이고,
        // 위쪽 여백도 지도 판과 같게 둬서 화면 높이가 달라도 경로 줄이 같은 높이에 온다(2026-12-09 사용자 결정).
        renderPath={crumbs => (
          <div className="shrink-0" style={{ paddingTop: `${mobileFrameTop(MAP_MOBILE_CAPTURE_FRAME_HEIGHT * window.innerWidth / SUMMARY_CAPTURE_FRAME_WIDTH)}px` }}>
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
