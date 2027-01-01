import type { ReactNode } from 'react'
import type { PathCrumb } from '@/components/PathBar'
import StockCandleChart from '@/components/StockCandleChart'
import StockChartView from '@/components/StockChartView'
import type { ChartStock } from '@/utils/chartTreeLookup'

// 종목 차트 화면(CHART)의 본문 — 경로 줄(이름을 누르면 그 분류의 지도로)과 일봉 차트. 한국·일본·미국 공통.

export default function MapStockChart({
  chartStock,
  marketLabel,
  market,
  closeChart,
  onGoToRoot,
  onEnterSector,
  renderPath,
  highlightedDepth,
}: {
  chartStock: ChartStock
  marketLabel: string
  market: 'korea' | 'japan' | 'usa' | 'taiwan'
  // 차트를 닫는다. 닫은 뒤에 할 일(지도 이동)을 넘기면 지도가 다시 그려진 뒤에 실행한다.
  closeChart: (afterClose?: () => void) => void
  // 전체 지도로 이동 / 분류 이름의 지도로 이동 — 페이지마다 줌아웃·분류 진입 방식이 달라 받는다.
  onGoToRoot: () => void
  onEnterSector: (sectorName: string) => void
  // 경로 줄을 직접 그린다(MOBILE 전용).
  renderPath?: (crumbs: PathCrumb[]) => ReactNode
  // 경로 줄에서 청록 칸을 켜 둘 분류 단계(0 = 대분류).
  highlightedDepth?: number
}) {
  return (
    <StockChartView
      marketLabel={marketLabel}
      sectors={chartStock.sectorPath}
      onClose={() => closeChart()}
      onGoToSector={name => closeChart(name === null ? onGoToRoot : () => { onEnterSector(name) })}
      renderPath={renderPath}
      highlightedDepth={highlightedDepth}
    >
      <StockCandleChart stockCode={chartStock.code} stockName={chartStock.name} market={market} />
    </StockChartView>
  )
}
