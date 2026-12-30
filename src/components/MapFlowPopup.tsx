import { useCallback, useMemo } from 'react'
import GroupFlowPopup, { GROUP_FLOW_POPUP_WIDTH, type GroupFlowTarget } from '@/components/GroupFlowPopup'
import type { PopupState } from '@/components/Popup'
import type { MarketId } from '@/markets/marketContract'
import { useDayFlow } from '@/markets/useDayFlow'
import type { HeatmapItem, HeatmapSectorNode } from '@/types/api'
import { groupFlow } from '@/utils/dayFlow'
import type { CurrencyUnit } from '@/utils/currencyUnit'
import type { FlowRange } from '@/utils/flowRange'
import { toPctSignedGrouped } from '@/utils/format'
import type { ColorScaleConfig } from '@/utils/heatmapColorScale'
import { isMarketValueExcluded, type MarketValueExclusions } from '@/utils/marketValueTier'
import { collectItems, computeSectorAverage, visibleItems } from '@/utils/sectorAverage'

const GAP = 2
const MARGIN = 8
const stockValueOf = (item: HeatmapItem) => item.changeRate

// PC MAP의 그룹·종목을 우클릭하면 뜨는 창 — GRAPH의 우클릭 창과 같은 부품이고, 지도 팝업에 있던 숫자를 제목 아래에 함께 적는다. 종목은 목록이 없다(2026-12-25 사용자 결정).
export default function MapFlowPopup({ popup, node, market, currencyUnit, range, excludedSectorIds, excludedTiers, useSimpleAverage, decimalPlaces, colorScale, onExclude, onOpenChart, onOpenStock, onClose }: {
  popup: PopupState
  // 필터를 거치지 않은 원본 그룹. 그룹 평균은 지도 이름표와 같은 규칙이라 원본으로 계산한다. 종목 창이면 null이다.
  node: HeatmapSectorNode | null
  market: MarketId
  currencyUnit: CurrencyUnit
  range: FlowRange
  excludedSectorIds: ReadonlySet<number>
  excludedTiers: MarketValueExclusions
  useSimpleAverage: boolean
  decimalPlaces: number
  colorScale: ColorScaleConfig
  onExclude: (sectorId: number, sectorName: string) => void
  // 차트를 우클릭 창에서 여는 설정일 때만 넘긴다.
  onOpenChart?: (stock: { code: string; name: string }) => void
  // 그룹 창의 종목명을 눌렀을 때.
  onOpenStock: (stock: { code: string; name: string }) => void
  onClose: () => void
}) {
  const dayFlow = useDayFlow(market, range.times, true)
  const flow = dayFlow.data?.flow ?? null
  const { excludeSector, chartStock } = popup
  const stockCode = chartStock?.code
  const series = useMemo(() => {
    if (!flow) return undefined
    if (node) return groupFlow(collectItems(node).filter(item => !isMarketValueExcluded(item, excludedTiers)), flow, useSimpleAverage)
    return stockCode === undefined ? undefined : flow.changeRates[stockCode]
  }, [flow, node, stockCode, excludedTiers, useSimpleAverage])
  // 그날 시세가 없는 종목은 선 자리에 안내 문구를 적는다.
  const isEmpty = flow !== null && (series?.filter(value => value !== null).length ?? 0) < 2
  // 그래프가 있으면 현재가·전일종가는 그래프 위에 적고 제목 아래에는 시가총액만 남긴다(2026-12-26 사용자 결정).
  const prices = node || isEmpty || dayFlow.isError ? undefined : popup.prices
  const target = useMemo<GroupFlowTarget>(() => {
    const { anchorRect: box, mapBounds: map } = popup
    // 지도 팝업처럼 박스 오른쪽에 붙이고, 자리가 없으면 왼쪽에 붙인다. 둘 다 모자라면 지도 안으로 밀어 넣는다.
    const left = box.left - GAP - GROUP_FLOW_POPUP_WIDTH
    const fitsRight = box.right + GAP + GROUP_FLOW_POPUP_WIDTH <= map.right - MARGIN
    const average = node && computeSectorAverage(node, excludedTiers)
    return {
      name: popup.title,
      level: node ? (popup.sectorLevel ?? -1) + 1 : 'stock',
      value: (average ? (useSimpleAverage ? average.simpleAvg : average.weightedAvg) : popup.changeRate) ?? 0,
      items: node ? visibleItems(node, excludedSectorIds, excludedTiers) : [],
      point: { x: !fitsRight && left >= map.left + MARGIN ? left : box.right + GAP, y: box.top },
      bounds: { right: map.right, bottom: map.bottom },
    }
  }, [popup, node, useSimpleAverage, excludedSectorIds, excludedTiers])
  const valueText = useCallback((value: number) => toPctSignedGrouped(value, decimalPlaces), [decimalPlaces])
  return (
    <GroupFlowPopup
      target={target}
      series={series}
      flow={flow}
      flowState={isEmpty ? 'empty' : flow ? 'ready' : dayFlow.isError ? 'error' : 'loading'}
      onRetry={() => void dayFlow.refetch()}
      startLabel={range.labels[0] ?? ''}
      endLabel={range.endLabel}
      slotCount={range.slotCount}
      valueText={valueText}
      valueOf={stockValueOf}
      colorScale={colorScale}
      // 종목의 첫 줄(등락률)은 제목 옆에 있다.
      summary={node ? popup.rows : popup.rows.slice(prices ? -1 : 1)}
      prices={prices}
      currencyUnit={currencyUnit}
      onExclude={excludeSector && (() => onExclude(excludeSector.id, excludeSector.name))}
      onOpenChart={onOpenChart && chartStock && (() => onOpenChart(chartStock))}
      onOpenStock={item => onOpenStock({ code: item.stockCode, name: item.stockName })}
      onClose={onClose}
    />
  )
}
