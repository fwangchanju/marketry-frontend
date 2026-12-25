import { Fragment, memo, useMemo, useRef, useState, type ReactNode } from 'react'
import FlowCompareChart, { type FlowCompareLine } from '@/components/FlowCompareChart'
import FlowLine from '@/components/FlowLine'
import FlowWithValue from '@/components/FlowWithValue'
import { GRAPH_NAME_CELL_CLASS, GRAPH_NAME_TEXT_CLASS } from '@/components/graphNameStyle'
import GraphPickDot from '@/components/GraphPickDot'
import ScrollArea from '@/components/ScrollArea'
import { useElementSize } from '@/hooks/useElementSize'
import type { HeatmapItem, HeatmapSectorNode } from '@/types/api'
import type { FlowSeries } from '@/utils/dayFlow'
import type { FlowSlotStore } from '@/utils/flowCompare'
import { FRAME_BADGE_CLASS, type frameBadgeStyle } from '@/utils/frameBadge'
import { resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'

const TITLE_HEIGHT = 32
// 그룹 흐름과 그룹 내 종목 사이. 두 목록이 한 덩어리로 보이지 않게 띄운다(2026-12-25 사용자 결정).
const LIST_GAP = 24
const ROW_MIN = 26
const ROW_MAX = 46

interface DetailRow {
  key: string
  name: string
  value: number
  marketValue: number
  series: FlowSeries | undefined
  // 이름을 누르면 차트로 간다.
  onOpen: () => void
}

// PC GRAPH 선 그래프의 화면 — 왼쪽 위아래에 그룹 흐름과 그룹 내 종목 목록을 반씩 두고, 오른쪽 전체에 고른 그룹의 큰 선 그래프를 둔다(2026-12-25 사용자 결정, 모든 그룹은 막대 화면에서 한눈에 본다).
// 그룹·종목·지수의 선을 늘 겹쳐 보인다. 비교하는 선은 눌러서 고른 줄이고, 고르기 전에는 종목 맨 윗줄이다. 마우스를 올리는 것만으로는 바뀌지 않는다.
export default function GraphDetail({ root, renderGroups, rowCount, badge, indexes, slotCount, slotLabels, slots, colorScale, order, action, groupValueOf, groupSeriesOf, itemsOf, stockValueOf, stockSeriesOf, onOpenStock }: {
  root: HeatmapSectorNode
  // 왼쪽 위의 그룹 목록. 줄 높이와 목록 높이는 이 화면이 정한다.
  renderGroups: (rowHeight: number, listHeight: number) => ReactNode
  // 그룹 줄 수. 그룹이 많으면 줄을 낮춘다.
  rowCount: number
  badge: ReturnType<typeof frameBadgeStyle>
  // 늘 겹쳐 그리는 지수. 한국은 코스피와 코스닥 둘이다.
  indexes: readonly FlowCompareLine[]
  slotCount: number
  slotLabels: readonly string[]
  slots: FlowSlotStore
  colorScale: ColorScaleConfig
  // 종목을 늘어놓는 순서와 그것을 고르는 버튼(그룹 내 종목 제목 줄).
  order: 'up' | 'down' | 'cap'
  action: ReactNode
  groupValueOf: (node: HeatmapSectorNode) => number | null
  groupSeriesOf: (node: HeatmapSectorNode) => FlowSeries
  itemsOf: (node: HeatmapSectorNode) => HeatmapItem[]
  stockValueOf: (item: HeatmapItem) => number | null
  stockSeriesOf: (item: HeatmapItem) => FlowSeries | undefined
  onOpenStock: (item: HeatmapItem) => void
}) {
  const ref = useRef<HTMLElement>(null)
  const { height } = useElementSize(ref)
  // 그룹을 바꿔도 이 칸을 새로 만들지 않는다. 새로 만들면 크기를 다시 재는 동안 차트가 한 번 튄다. 그래서 고정한 줄은 고른 그룹과 함께 기억한다.
  const [pin, setPin] = useState<{ rootId: number; key: string } | null>(null)
  const pinned = pin?.rootId === root.sectorId ? pin.key : null
  const stocks = useMemo(() => {
    const scoreOf = (row: DetailRow) => (order === 'cap' ? row.marketValue : order === 'up' ? row.value : -row.value)
    return itemsOf(root).flatMap(item => {
      const value = stockValueOf(item)
      return value === null ? [] : [{ key: `stock:${item.stockCode}`, name: item.stockName, value, marketValue: item.totalMarketValue, series: stockSeriesOf(item), onOpen: () => onOpenStock(item) }]
    }).sort((a, b) => scoreOf(b) - scoreOf(a))
  }, [root, order, itemsOf, stockValueOf, stockSeriesOf, onOpenStock])
  const compared = stocks.find(row => row.key === pinned) ?? stocks[0]
  const group = useMemo(() => ({ key: `group:${root.sectorId}`, name: root.sectorName, value: groupValueOf(root) ?? 0, series: groupSeriesOf(root) }), [root, groupValueOf, groupSeriesOf])
  const others = useMemo<FlowCompareLine[]>(() => [
    ...indexes,
    ...(compared?.series ? [{ key: compared.key, name: compared.name, value: compared.value, series: compared.series, color: 'var(--ui-white)' }] : []),
  ], [indexes, compared])

  const upColor = resolveHeatmapExtremeColor(1, colorScale)
  const downColor = resolveHeatmapExtremeColor(-1, colorScale)
  // 넓은 것부터 지수, 그룹, 종목 순서다(2026-12-25 사용자 결정). 그룹의 색은 큰 그래프 끝의 이름표와 같다.
  const names = [...indexes, { key: group.key, name: group.name, color: group.value < 0 ? downColor : upColor }, ...others.slice(indexes.length)]
  const rowsHeight = Math.max(0, height - TITLE_HEIGHT - LIST_GAP)
  const rowHeight = Math.min(ROW_MAX, Math.max(ROW_MIN, rowsHeight / Math.max(1, rowCount)))
  // 가운데 제목 한 줄을 뺀 나머지를 두 목록이 반씩 쓴다. 그룹이 적어도 칸의 자리와 크기는 그대로다.
  const listRows = Math.max(4, Math.floor(rowsHeight / rowHeight + 0.01) - 1)
  const groupListRows = Math.ceil(listRows / 2)
  return (
    <section ref={ref} aria-label={`${root.sectorName} 자세히`} data-graph-detail className="relative min-h-[320px] min-w-0 flex-1">
      {/* 두 목록의 길이가 화면 높이를 늘리지 않게 띄워 둔다. */}
      <div className="absolute inset-0 flex gap-4">
        <div className="flex min-w-[440px] shrink-0 basis-[36%] flex-col">
          {height > 0 && renderGroups(rowHeight, groupListRows * rowHeight)}
          <DetailList key={root.sectorId} rows={stocks} listHeight={(listRows - groupListRows) * rowHeight} {...{ action, rowHeight, slotCount, colorScale, badge }} selectedKey={compared?.key ?? null} onPin={key => setPin({ rootId: root.sectorId, key })} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="mb-1 flex h-7 min-w-0 shrink-0 items-center">
            {/* 배지는 다른 칸처럼 칸의 내용을 말하고, 견주는 지수·그룹·종목의 이름은 배지 옆에 선과 같은 색으로 둔다(2026-12-25 사용자 결정). */}
            <h2 className={`mr-1.5 ${badge.badgeClassName ?? FRAME_BADGE_CLASS}`} style={badge.badgeStyle}>흐름 비교</h2>
            <p data-flow-names className="flex min-w-0 items-center text-[15px] font-bold">
              {names.map((line, position) => (
                <Fragment key={line.key}>
                  {position > 0 && <span aria-hidden="true" className="shrink-0 text-ui-muted">·</span>}
                  <span className="min-w-0 truncate px-1.5" style={{ color: line.color }}>{line.name}</span>
                </Fragment>
              ))}
            </p>
          </div>
          <div className="shrink-0" style={{ height: (listRows + 1) * rowHeight + LIST_GAP }}>
            <FlowCompareChart group={group} others={others} upColor={upColor} downColor={downColor} slotCount={slotCount} slotLabels={slotLabels} slots={slots} />
          </div>
        </div>
      </div>
    </section>
  )
}

interface ListProps {
  action: ReactNode
  rows: DetailRow[]
  rowHeight: number
  listHeight: number
  slotCount: number
  colorScale: ColorScaleConfig
  badge: ReturnType<typeof frameBadgeStyle>
  // 눌러 고정한 줄. 없으면 종목 맨 윗줄.
  selectedKey: string | null
  onPin: (key: string) => void
}

function DetailList({ action, rows, rowHeight, listHeight, badge, selectedKey, ...rowProps }: ListProps) {
  return (
    <div className="@container min-w-0">
      <div className="flex items-center gap-2" style={{ height: rowHeight, marginTop: LIST_GAP }}>
        <h3 className={badge.badgeClassName ?? FRAME_BADGE_CLASS} style={badge.badgeStyle}>그룹 내 종목</h3>
        <span className="shrink-0 text-[13px] text-ui-muted tabular-nums">{rows.length}종목</span>
        <div className="ml-auto">{action}</div>
      </div>
      <div className="relative" style={{ height: listHeight }}>
        <ScrollArea overlay scrollLabel="그룹 내 종목 목록" className="h-full" contentClassName="min-h-full">
          {rows.map(row => <DetailListRow key={row.key} row={row} rowHeight={rowHeight} isSelected={row.key === selectedKey} {...rowProps} />)}
        </ScrollArea>
      </div>
    </div>
  )
}

const DetailListRow = memo(function DetailListRow({ row, rowHeight, isSelected, slotCount, colorScale, onPin }: Pick<ListProps, 'rowHeight' | 'slotCount' | 'colorScale' | 'onPin'> & { row: DetailRow; isSelected: boolean }) {
  return (
    <div data-detail-row={row.key} className="flex cursor-pointer items-center gap-2 border-t border-ui-white/10 text-[15px] hover:bg-ui-white/10" style={{ height: rowHeight }} onClick={() => onPin(row.key)}>
      {/* 동그라미(26px)와 이름 칸을 더한 폭이 위 그룹 줄과 같아 두 목록의 선이 나란히 시작한다. */}
      <GraphPickDot isSelected={isSelected} />
      <div className={`flex w-[112px] shrink-0 ${GRAPH_NAME_CELL_CLASS}`}>
        <button type="button" onClick={event => { event.stopPropagation(); row.onOpen() }} className={`min-w-0 max-w-full cursor-pointer truncate border-0 bg-transparent px-1 py-0 font-bold text-ui-white hover:bg-ui-white/35 focus-visible:outline focus-visible:outline-ui-white ${GRAPH_NAME_TEXT_CLASS}`}>{row.name}</button>
      </div>
      <div className="flex h-full min-w-0 flex-1">
        <FlowWithValue size="graph" value={row.value} colorScale={colorScale}>
          <button type="button" aria-label={`${row.name} 비교`} aria-pressed={isSelected} className="block h-full min-w-0 flex-1 cursor-pointer border-0 bg-transparent p-0 focus-visible:outline focus-visible:outline-ui-white">
            <FlowLine series={row.series} slotCount={slotCount} upColor={resolveHeatmapExtremeColor(1, colorScale)} downColor={resolveHeatmapExtremeColor(-1, colorScale)} />
          </button>
        </FlowWithValue>
      </div>
    </div>
  )
})
