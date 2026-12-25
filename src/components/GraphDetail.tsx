import { Fragment, memo, useMemo, useRef, useState, type ReactNode } from 'react'
import EmptyMessage from '@/components/EmptyMessage'
import FlowCompareChart, { type FlowCompareLine } from '@/components/FlowCompareChart'
import FlowLine from '@/components/FlowLine'
import FlowWithValue from '@/components/FlowWithValue'
import { GRAPH_NAME_CELL_CLASS, GRAPH_NAME_TEXT_CLASS } from '@/components/graphNameStyle'
import { ChevronRightIcon } from '@/components/icons/AppIcons'
import ScrollArea from '@/components/ScrollArea'
import { useElementSize } from '@/hooks/useElementSize'
import type { HeatmapItem, HeatmapSectorNode } from '@/types/api'
import type { FlowSeries } from '@/utils/dayFlow'
import { detailNodes, subgroupListPath, type FlowSlotStore } from '@/utils/flowCompare'
import { FRAME_BADGE_CLASS, type frameBadgeStyle } from '@/utils/frameBadge'
import { resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'

const TITLE_HEIGHT = 32
const ROW_MIN = 26
const ROW_MAX = 46
// 위쪽 큰 그래프가 차지하는 높이 비율. 줄 높이의 배수로 맞춰 아래 목록이 왼쪽 그룹 줄과 나란하다.
const CHART_RATIO = 0.44
// 종목 목록을 오른쪽에 세우면 아래에는 하위 그룹(대부분 2~7개)만 남아 큰 그래프를 더 키운다(2026-12-25 사용자 결정, 18줄이면 10줄).
const TALL_CHART_RATIO = 0.55
// 이 칸이 이보다 넓으면 종목 목록을 오른쪽에 위아래로 길게 세운다. 좁으면 하위 그룹 옆에 둔다.
const TALL_STOCKS_MIN_WIDTH = 700

interface DetailRow {
  key: string
  name: string
  value: number
  marketValue: number
  series: FlowSeries | undefined
  // 이름을 누르면: 하위 그룹은 한 단계 안으로, 종목은 차트로.
  onOpen: () => void
}

// PC GRAPH 선 그래프의 자세히 칸 — 고른 그룹의 큰 선 그래프와 하위 그룹·종목 목록(2026-12-25 사용자 결정).
// 그룹·종목·지수 세 선을 늘 겹쳐 보인다. 비교하는 선은 마우스를 올린 줄, 눌러 고정한 줄, 종목 맨 윗줄 순서로 정한다.
export default function GraphDetail({ root, path, onChangePath, rowCount, badge, index, slotCount, slotLabels, slots, colorScale, order, action, groupValueOf, groupSeriesOf, childrenOf, itemsOf, stockValueOf, stockSeriesOf, onOpenStock }: {
  root: HeatmapSectorNode
  // 고른 그룹에서 하위 그룹으로 들어간 길(sectorId).
  path: readonly number[]
  onChangePath: (path: number[]) => void
  // 왼쪽 그룹 칸의 줄 수. 줄 높이를 같게 맞춘다.
  rowCount: number
  badge: ReturnType<typeof frameBadgeStyle>
  index: FlowCompareLine | null
  slotCount: number
  slotLabels: readonly string[]
  slots: FlowSlotStore
  colorScale: ColorScaleConfig
  // 두 목록을 늘어놓는 순서와 그것을 고르는 버튼(그룹 내 종목 제목 옆).
  order: 'up' | 'down' | 'cap'
  action: ReactNode
  groupValueOf: (node: HeatmapSectorNode) => number | null
  groupSeriesOf: (node: HeatmapSectorNode) => FlowSeries
  childrenOf: (node: HeatmapSectorNode) => HeatmapSectorNode[]
  itemsOf: (node: HeatmapSectorNode) => HeatmapItem[]
  stockValueOf: (item: HeatmapItem) => number | null
  stockSeriesOf: (item: HeatmapItem) => FlowSeries | undefined
  onOpenStock: (item: HeatmapItem, sectorPath: string[]) => void
}) {
  const ref = useRef<HTMLElement>(null)
  const { width, height } = useElementSize(ref)
  const nodes = useMemo(() => detailNodes(root, path), [root, path])
  const node = nodes[nodes.length - 1]
  const [hovered, setHovered] = useState<string | null>(null)
  // 그룹을 바꿔도 이 칸을 새로 만들지 않는다. 새로 만들면 크기를 다시 재는 동안 차트가 한 번 튄다. 그래서 고정한 줄은 고른 그룹과 함께 기억한다.
  const [pin, setPin] = useState<{ rootId: number; key: string } | null>(null)
  const pinned = pin?.rootId === root.sectorId ? pin.key : null
  const { groups, stocks } = useMemo(() => {
    const scoreOf = (row: DetailRow) => (order === 'cap' ? row.marketValue : order === 'up' ? row.value : -row.value)
    const sorted = (rows: DetailRow[]) => rows.sort((a, b) => scoreOf(b) - scoreOf(a))
    const listPath = subgroupListPath(nodes, entry => childrenOf(entry).length > 0)
    const ids = listPath.slice(1).map(entry => entry.sectorId)
    const names = nodes.map(entry => entry.sectorName)
    return {
      groups: sorted(childrenOf(listPath[listPath.length - 1]).flatMap(child => {
        const value = groupValueOf(child)
        if (value === null) return []
        const marketValue = itemsOf(child).reduce((sum, item) => sum + item.totalMarketValue, 0)
        return [{ key: `group:${child.sectorId}`, name: child.sectorName, value, marketValue, series: groupSeriesOf(child), onOpen: () => onChangePath([...ids, child.sectorId]) }]
      })),
      stocks: sorted(itemsOf(node).flatMap(item => {
        const value = stockValueOf(item)
        return value === null ? [] : [{ key: `stock:${item.stockCode}`, name: item.stockName, value, marketValue: item.totalMarketValue, series: stockSeriesOf(item), onOpen: () => onOpenStock(item, names) }]
      })),
    }
  }, [nodes, node, order, childrenOf, groupValueOf, groupSeriesOf, itemsOf, stockValueOf, stockSeriesOf, onChangePath, onOpenStock])
  const rowOf = (key: string | null) => (key === null ? undefined : groups.find(row => row.key === key) ?? stocks.find(row => row.key === key))
  const currentKey = `group:${node.sectorId}`
  // 지금 보는 그룹 자신과는 비교하지 않는다.
  const otherRowOf = (key: string | null) => (key === currentKey ? undefined : rowOf(key))
  // 골라 둔 줄은 다른 줄에 마우스를 올려도 선택 색이 남는다.
  const selected = otherRowOf(pinned) ?? stocks[0]
  const compared = otherRowOf(hovered) ?? selected
  const group = useMemo(() => ({ key: `group:${node.sectorId}`, name: node.sectorName, value: groupValueOf(node) ?? 0, series: groupSeriesOf(node) }), [node, groupValueOf, groupSeriesOf])
  const others = useMemo<FlowCompareLine[]>(() => [
    ...(index ? [index] : []),
    ...(compared?.series ? [{ key: compared.key, name: compared.name, value: compared.value, series: compared.series, color: 'var(--ui-white)' }] : []),
  ], [index, compared])

  const isTall = width >= TALL_STOCKS_MIN_WIDTH
  const rowsHeight = Math.max(0, height - TITLE_HEIGHT)
  const rowHeight = Math.min(ROW_MAX, Math.max(ROW_MIN, rowsHeight / Math.max(1, rowCount)))
  // 그룹이 적어 왼쪽 줄이 화면을 다 채우지 못해도 이 칸은 아래까지 쓴다.
  const totalRows = Math.max(1, Math.floor(rowsHeight / rowHeight + 0.01))
  const chartRows = Math.max(3, Math.round(totalRows * (isTall ? TALL_CHART_RATIO : CHART_RATIO)))
  const listHeight = Math.max(rowHeight * 2, (totalRows - chartRows - 1) * rowHeight)
  const listProps = { rowHeight, listHeight, slotCount, colorScale, badge, currentKey, selectedKey: selected?.key ?? null, comparedKey: compared?.key ?? null, onHover: setHovered, onPin: (key: string) => setPin({ rootId: root.sectorId, key }) }
  const stockList = <DetailList key={currentKey} title="그룹 내 종목" unit="종목" rows={stocks} action={action} isTall={isTall} {...listProps} listHeight={isTall ? totalRows * rowHeight : listHeight} />
  return (
    <section ref={ref} aria-label={`${node.sectorName} 자세히`} data-graph-detail className="relative min-w-0 flex-1 pl-4">
      {/* 이 칸의 높이가 왼쪽 칸을 늘리지 않게 띄워 둔다. */}
      <div className="absolute inset-0 left-4 flex gap-4">
        <div className="flex min-w-0 flex-[3] flex-col">
        <div className="mb-1 flex h-7 min-w-0 shrink-0 items-center">
          {/* 배지는 다른 칸처럼 칸의 내용을 말하고, 고른 그룹의 이름은 배지 옆에 둔다(2026-12-25 사용자 결정). */}
          <h2 className={`mr-1.5 ${badge.badgeClassName ?? FRAME_BADGE_CLASS}`} style={badge.badgeStyle}>흐름 비교</h2>
          {nodes.slice(0, -1).map((entry, depth) => (
            <Fragment key={entry.sectorId}>
              <button type="button" onClick={() => { setPin(null); onChangePath(nodes.slice(1, depth + 1).map(parent => parent.sectorId)) }} className="min-w-0 cursor-pointer truncate border-0 bg-transparent px-1 py-0 text-[14px] text-ui-muted hover:bg-ui-white/35 hover:text-ui-white focus-visible:outline focus-visible:outline-ui-white">{entry.sectorName}</button>
              <ChevronRightIcon className="mx-0.5 h-4 w-4 shrink-0 text-ui-muted" aria-hidden="true" />
            </Fragment>
          ))}
          <span className="min-w-0 truncate px-1 text-[15px] font-bold text-ui-white">{node.sectorName}</span>
        </div>
          <div className="shrink-0" style={{ height: chartRows * rowHeight }}>
            <FlowCompareChart group={group} others={others} upColor={resolveHeatmapExtremeColor(1, colorScale)} downColor={resolveHeatmapExtremeColor(-1, colorScale)} slotCount={slotCount} slotLabels={slotLabels} slots={slots} />
          </div>
          {/* 어느 그룹을 골라도 칸의 자리와 크기가 바뀌지 않게, 하위 그룹이 없어도 칸을 비워 둔다(2026-12-25 사용자 결정). */}
          <div className="flex gap-4">
            <DetailList key={root.sectorId} title="하위 그룹" unit="그룹" rows={groups} emptyMessage="하위 그룹이 없습니다." {...listProps} />
            {!isTall && stockList}
          </div>
        </div>
        {isTall && <div className="flex min-w-0 flex-[2]">{stockList}</div>}
      </div>
    </section>
  )
}

interface ListProps {
  title: string
  // 제목 옆 개수 뒤에 붙는 말(9종목·2그룹).
  unit: string
  action?: ReactNode
  rows: DetailRow[]
  emptyMessage?: string
  // 제목이 이 칸의 맨 위 제목 줄에 놓이는지.
  isTall?: boolean
  rowHeight: number
  listHeight: number
  slotCount: number
  colorScale: ColorScaleConfig
  badge: ReturnType<typeof frameBadgeStyle>
  // 하위 그룹 목록에서 지금 보는 그룹.
  currentKey: string
  // 눌러 고정한 줄. 없으면 종목 맨 윗줄.
  selectedKey: string | null
  comparedKey: string | null
  onHover: (key: string | null) => void
  onPin: (key: string) => void
}

function DetailList({ title, unit, action, rows, emptyMessage, isTall = false, rowHeight, listHeight, badge, currentKey, selectedKey, comparedKey, ...rowProps }: ListProps) {
  return (
    <div className="@container min-w-0 flex-1" onMouseLeave={() => rowProps.onHover(null)}>
      <div className={`flex items-center gap-2 ${isTall ? 'mb-1 h-7' : 'border-t border-ui-white/10'}`} style={isTall ? undefined : { height: rowHeight }}>
        <h3 className={badge.badgeClassName ?? FRAME_BADGE_CLASS} style={badge.badgeStyle}>{title}</h3>
        <span className="shrink-0 text-[13px] text-ui-muted tabular-nums">{rows.length}{unit}</span>
        {action && <div className="ml-auto">{action}</div>}
      </div>
      <div className="relative" style={{ height: listHeight }}>
        {rows.length === 0 && emptyMessage && <EmptyMessage message={emptyMessage} topClass="top-0" />}
        <ScrollArea overlay scrollLabel={`${title} 목록`} className="h-full" contentClassName="min-h-full">
          {rows.map(row => <DetailListRow key={row.key} row={row} rowHeight={rowHeight} isCurrent={row.key === currentKey} isSelected={row.key === selectedKey} isCompared={row.key === comparedKey} {...rowProps} />)}
        </ScrollArea>
      </div>
    </div>
  )
}

// 칸이 250px보다 좁으면 선을 빼고 이름과 등락률만 보인다.
const DetailListRow = memo(function DetailListRow({ row, rowHeight, isCurrent, isSelected, isCompared, slotCount, colorScale, onHover, onPin }: Pick<ListProps, 'rowHeight' | 'slotCount' | 'colorScale' | 'onHover' | 'onPin'> & { row: DetailRow; isCurrent: boolean; isSelected: boolean; isCompared: boolean }) {
  return (
    <div data-detail-row={row.key} aria-current={isCurrent || undefined} className={`flex cursor-pointer items-center gap-2 border-t border-ui-white/10 text-[15px] ${isCurrent || isSelected ? 'bg-[var(--brand)]/20' : isCompared ? 'bg-ui-white/10' : ''}`} style={{ height: rowHeight }} onMouseEnter={() => onHover(row.key)} onClick={() => onPin(row.key)}>
      <div className={`flex w-[116px] shrink-0 @max-[250px]:w-auto @max-[250px]:min-w-0 @max-[250px]:flex-1 ${GRAPH_NAME_CELL_CLASS}`}>
        <button type="button" onClick={event => { event.stopPropagation(); row.onOpen() }} className={`min-w-0 max-w-full cursor-pointer truncate border-0 bg-transparent px-1 py-0 font-bold text-ui-white hover:bg-ui-white/35 focus-visible:outline focus-visible:outline-ui-white ${GRAPH_NAME_TEXT_CLASS}`}>{row.name}</button>
      </div>
      {/* 선을 빼는 좁은 칸에서는 남는 폭을 이름이 쓴다. */}
      <div className="flex h-full min-w-0 flex-1 @max-[250px]:flex-none">
        <FlowWithValue size="graph" value={row.value} colorScale={colorScale}>
          <button type="button" aria-label={`${row.name} 비교`} aria-pressed={isSelected} className="block @max-[250px]:hidden h-full min-w-0 flex-1 cursor-pointer border-0 bg-transparent p-0 focus-visible:outline focus-visible:outline-ui-white">
            <FlowLine series={row.series} slotCount={slotCount} upColor={resolveHeatmapExtremeColor(1, colorScale)} downColor={resolveHeatmapExtremeColor(-1, colorScale)} />
          </button>
        </FlowWithValue>
      </div>
    </div>
  )
})
