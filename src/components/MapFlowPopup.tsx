import { useCallback, useMemo } from 'react'
import GroupFlowPopup, { GROUP_FLOW_POPUP_WIDTH, type GroupFlowTarget } from '@/components/GroupFlowPopup'
import type { PopupState } from '@/components/Popup'
import type { MarketId } from '@/markets/marketContract'
import { MARKET_SESSIONS } from '@/markets/marketSessions'
import { useDayFlow } from '@/markets/useDayFlow'
import type { HeatmapItem, HeatmapSectorNode } from '@/types/api'
import { groupFlow } from '@/utils/dayFlow'
import type { CurrencyUnit } from '@/utils/currencyUnit'
import type { FlowRange } from '@/utils/flowRange'
import type { ListOnlySession } from '@/utils/listOnlySession'
import { dateWithWeekday, toPctSignedGrouped } from '@/utils/format'
import type { ColorScaleConfig } from '@/utils/heatmapColorScale'
import { isMarketValueExcluded, type MarketValueExclusions } from '@/utils/marketValueTier'
import { collectItems, computeSectorAverage, visibleItems } from '@/utils/sectorAverage'

const GAP = 2
const MARGIN = 8
// LIST_POPUP_WIDTH_CLASS의 최대 너비와 같다.
const LIST_POPUP_MAX_WIDTH = 340
// 툴바의 세션 표시와 같은 색.
const SESSION_COLORS: Record<ListOnlySession, string> = { '프리마켓': MARKET_SESSIONS.USA.dotColors['프리마켓'], '애프터마켓 별도': MARKET_SESSIONS.USA.dotColors['애프터마켓'] }
const stockValueOf = (item: HeatmapItem) => item.changeRate

// PC MAP의 그룹·종목을 우클릭하면 뜨는 창 — TREND의 그룹 창과 같은 부품(GroupFlowPopup)이고, 지도 팝업에 있던 숫자를 제목 아래에 함께 적는다. 종목은 목록이 없다(2026-12-25 사용자 결정).
export default function MapFlowPopup({ popup, node, market, currencyUnit, range, listSession, excludedSectorIds, excludedTiers, useSimpleAverage, decimalPlaces, colorScale, onExclude, onOpenStock, onClose }: {
  popup: PopupState
  // 지도 이름표의 평균을 만든 그룹. 평소에는 필터를 거치지 않은 원본이고, 등락 방향을 켠 동안에는 걸러진 그룹이다. 종목 창이면 null이다.
  node: HeatmapSectorNode | null
  market: MarketId
  currencyUnit: CurrencyUnit
  // 목록만 보이는 세션이면 null이다.
  range: FlowRange | null
  // 프리마켓·애프터마켓 별도 — 제목 아래에 날짜와 세션을 적고 목록만 보인다.
  listSession: { label: ListOnlySession; date: string } | null
  excludedSectorIds: ReadonlySet<number>
  excludedTiers: MarketValueExclusions
  useSimpleAverage: boolean
  decimalPlaces: number
  colorScale: ColorScaleConfig
  onExclude: (sectorId: number, sectorName: string) => void
  // 종목 창의 차트 아이콘이나 그룹 창의 종목명을 눌렀을 때.
  onOpenStock: (stock: { code: string; name: string }) => void
  onClose: () => void
}) {
  const dayFlow = useDayFlow(market, range?.times ?? null, range !== null)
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
    const maxWidth = range ? GROUP_FLOW_POPUP_WIDTH : LIST_POPUP_MAX_WIDTH
    const left = box.left - GAP - maxWidth
    const fitsRight = box.right + GAP + maxWidth <= map.right - MARGIN
    const fitsLeft = left >= map.left + MARGIN
    const average = node && computeSectorAverage(node, excludedTiers)
    return {
      name: popup.title,
      level: node ? (popup.sectorLevel ?? -1) + 1 : 'stock',
      value: (average ? (useSimpleAverage ? average.simpleAvg : average.weightedAvg) : popup.changeRate) ?? 0,
      items: node ? visibleItems(node, excludedSectorIds, excludedTiers) : [],
      point: { x: range && !fitsRight && fitsLeft ? left : box.right + GAP, y: box.top },
      // 목록만 있는 창은 너비가 내용에 따라 달라서, 자리를 잰 뒤 박스 왼쪽에 붙인다.
      leftEnd: !range && fitsLeft ? box.left - GAP : undefined,
      bounds: { right: map.right, bottom: map.bottom },
    }
  }, [popup, node, range, useSimpleAverage, excludedSectorIds, excludedTiers])
  const valueText = useCallback((value: number) => toPctSignedGrouped(value, decimalPlaces), [decimalPlaces])
  return (
    <GroupFlowPopup
      target={target}
      series={series}
      flow={flow}
      flowState={range === null ? 'none' : isEmpty ? 'empty' : flow ? 'ready' : dayFlow.isError ? 'error' : 'loading'}
      onRetry={() => void dayFlow.refetch()}
      startLabel={range?.labels[0] ?? ''}
      endLabel={range?.endLabel ?? ''}
      slotCount={range?.slotCount ?? 0}
      valueText={valueText}
      valueOf={stockValueOf}
      colorScale={colorScale}
      // 종목의 첫 줄(등락률)은 제목 옆에 있다.
      summary={listSession ? [dateWithWeekday(listSession.date), ...(node ? [`${target.items.length}종목`] : [])] : node ? popup.rows : popup.rows.slice(prices ? -1 : 1)}
      session={listSession ? { label: listSession.label, color: SESSION_COLORS[listSession.label] } : undefined}
      details={listSession && !node ? popup.rows.slice(1) : undefined}
      prices={prices}
      currencyUnit={currencyUnit}
      onExclude={excludeSector && (() => onExclude(excludeSector.id, excludeSector.name))}
      onOpenChart={chartStock && (() => onOpenStock(chartStock))}
      onOpenStock={item => onOpenStock({ code: item.stockCode, name: item.stockName })}
      onClose={onClose}
    />
  )
}
