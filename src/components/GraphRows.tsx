import { GRAPH_NAME_CELL_CLASS, GRAPH_NAME_TEXT_CLASS } from '@/components/graphNameStyle'
import { useEffect, useRef, type ReactNode } from 'react'
import { ChevronRightIcon } from '@/components/icons/AppIcons'
import FlowCursor from '@/components/FlowCursor'
import FlowLine from '@/components/FlowLine'
import FlowWithValue from '@/components/FlowWithValue'
import type { RankColumnItem } from '@/utils/rankItems'
import GraphPickDot from '@/components/GraphPickDot'
import RankBarTrack from '@/components/RankBarTrack'
import ScrollArea from '@/components/ScrollArea'
import type { FlowSeries } from '@/utils/dayFlow'
import { FRAME_BADGE_CLASS, type frameBadgeStyle } from '@/utils/frameBadge'
import { resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { RANK_AXIS_BREAK_GAP_PX, buildRankAxis } from '@/utils/rankAxis'

const DECIMALS = 1
const VALUE_WIDTH = 82

export interface GraphRow {
  // 두 칸이 같은 줄을 가리키는 값.
  key: string
  // 이 줄에 그릴 것이 없으면(생략 줄 옆 종목 칸 등) null이다. 줄 자리는 남긴다.
  item: RankColumnItem | null
  series?: FlowSeries
  onSelect?: () => void
  // 오른쪽 자세히 칸에 이 그룹을 크게 보인다. 이름 밖의 줄을 누르면 부른다.
  onPick?: () => void
}

// PC GRAPH의 한 칸(그룹 또는 그룹 내 상위·하위종목). 막대와 선 모두 두 칸의 같은 줄이 나란히 오도록 줄 높이를 똑같이 나눈다. 줄이 baseRows보다 적으면 모자란 줄만큼 아래를 비워, 국가를 바꿔도 줄 간격이 같다(2026-12-30 사용자 결정).
export default function GraphRows({ title, badge, action, rows, baseRows, hasNext = false, className = 'flex-1', scroll, pickedKey = null, hoveredKey, onHover, view, slotCount, colorScale, highlightColor, applyAxisBreak, unit }: {
  title: string
  badge: ReturnType<typeof frameBadgeStyle>
  action?: ReactNode
  rows: GraphRow[]
  // 줄 간격을 정하는 줄 수(graphBaseRows).
  baseRows: number
  // 오른쪽에 칸이 더 있으면 칸 사이 24px을 줄 안쪽 여백으로 넣는다. 밝아진 줄이 칸 사이에서 끊기지 않는다.
  hasNext?: boolean
  // 줄 높이와 목록 높이를 정해 두고 넘치는 줄은 스크롤한다. 없으면 줄이 칸의 높이를 나눠 채운다.
  scroll?: { rowHeight: number; listHeight: number }
  // 칸의 너비.
  className?: string
  // 오른쪽에 크게 보이는 그룹의 줄. 자세히 칸이 없으면 null이다.
  pickedKey?: string | null
  // 마우스를 올린 줄. 두 칸이 같은 값을 써서 그룹과 종목이 한 줄로 이어져 밝아진다(2026-12-24 사용자 결정).
  hoveredKey: string | null
  onHover: (key: string | null) => void
  view: 'bar' | 'flow'
  // 막대 숫자 뒤 단위.
  unit: '%' | '%p'
  slotCount: number
  colorScale: ColorScaleConfig
  highlightColor: string
  applyAxisBreak: boolean
}) {
  const axis = buildRankAxis(rows.flatMap(row => (row.item ? [row.item] : [])), applyAxisBreak)
  // 스크롤하는 목록은 고른 줄을 동그라미로 보인다. 동그라미와 이름 칸을 더한 폭은 그대로라 선의 자리가 바뀌지 않는다.
  const nameWidth = scroll ? 'w-[112px]' : 'w-[134px]'
  const rowStyle = scroll && { height: scroll.rowHeight }
  const emptyRows = scroll ? 0 : Math.max(0, baseRows - rows.length)
  const reservedWidth = VALUE_WIDTH + (axis.hasBreak ? RANK_AXIS_BREAK_GAP_PX : 0)
  const viewportRef = useRef<HTMLDivElement>(null)
  // 차트나 지도에 다녀와서 보던 그룹이 목록 밖에 있으면 보이는 데까지 내린다.
  useEffect(() => {
    const viewport = viewportRef.current
    const row = pickedKey === null ? null : viewport?.querySelector(`[data-graph-row="${CSS.escape(pickedKey)}"]`)
    if (!viewport || !row) return
    const view = viewport.getBoundingClientRect()
    const { top, bottom } = row.getBoundingClientRect()
    if (bottom > view.bottom) viewport.scrollTop += bottom - view.bottom
    else if (top < view.top) viewport.scrollTop -= view.top - top
  }, [pickedKey])
  const list = (
    <div data-flow-list className="relative flex min-h-0 flex-1 flex-col" onMouseLeave={() => onHover(null)}>
      {rows.map(row => {
        const { item } = row
        const rowClass = `relative flex ${scroll ? 'shrink-0' : 'max-h-[46px] min-h-[26px] flex-1'} items-center ${scroll ? 'gap-2' : 'gap-3'} border-t border-ui-white/10 text-base ${hasNext ? 'pr-6' : ''}`
        if (item === null) return <div key={row.key} className={rowClass} style={rowStyle} onMouseEnter={() => onHover(null)} />
        if (item.hiddenCount !== undefined) return <div key={row.key} className={`${rowClass} text-ui-muted`} style={rowStyle} onMouseEnter={() => onHover(null)}>{scroll && <GraphPickDot isSelected={false} isPickable={false} />}<span role="img" aria-label={item.sectorName} className={`${nameWidth} shrink-0 px-1 font-bold ${GRAPH_NAME_TEXT_CLASS}`}>⋮</span></div>
        const nameClass = `min-w-0 max-w-full truncate rounded px-1 font-bold ${GRAPH_NAME_TEXT_CLASS}`
        const nameColor = item.isReference ? highlightColor : 'var(--ui-white)'
        return (
          <div
            key={row.key}
            data-graph-row={row.key}
            className={`${rowClass} ${hoveredKey === row.key ? 'bg-ui-white/10' : ''} ${row.onPick ? 'cursor-pointer' : ''}`}
            style={rowStyle}
            onMouseEnter={() => onHover(row.key)}
            onClick={row.onPick}
          >
            {scroll && <GraphPickDot isSelected={pickedKey === row.key} isPickable={row.onPick !== undefined} />}
            <div className={`flex ${nameWidth} shrink-0 ${GRAPH_NAME_CELL_CLASS}`}>
              {row.onSelect ? (
                <button type="button" onClick={event => { event.stopPropagation(); row.onSelect?.() }} className={`${nameClass} cursor-pointer appearance-none border-0 bg-transparent hover:bg-ui-white/35 focus-visible:outline focus-visible:outline-ui-white`} style={{ color: nameColor }}>{item.sectorName}</button>
              ) : (
                <span className={nameClass} style={{ color: nameColor }}>{item.sectorName}</span>
              )}
            </div>
            {view === 'bar' ? (
              <div className="relative h-[60%] max-h-[26px] min-w-0 flex-1">
                <RankBarTrack unit={unit} item={item} bar={axis.barOf(item)} reservedWidth={reservedWidth} highlightColor={highlightColor} colorScale={colorScale} decimalPlaces={DECIMALS} />
              </div>
            ) : (
              <FlowWithValue size="graph" value={item.value} colorScale={colorScale}>
                <FlowCell label={`${item.sectorName} 크게 보기`} isPicked={pickedKey === row.key} isPickable={row.onPick !== undefined}>
                  <FlowLine
                    series={row.series}
                    slotCount={slotCount}
                    upColor={item.isReference ? highlightColor : resolveHeatmapExtremeColor(1, colorScale)}
                    downColor={item.isReference ? highlightColor : resolveHeatmapExtremeColor(-1, colorScale)}
                  />
                </FlowCell>
              </FlowWithValue>
            )}
            {hasNext && !item.isReference && <ChevronRightIcon className="pointer-events-none absolute top-1/2 right-1 h-4 w-4 -translate-y-1/2 text-ui-muted" aria-hidden="true" />}
          </div>
        )
      })}
      {emptyRows > 0 && <div data-graph-empty-rows aria-hidden="true" style={{ flex: `${emptyRows} 1 ${emptyRows}px`, maxHeight: emptyRows * 46 }} />}
      {view === 'flow' && <FlowCursor />}
    </div>
  )
  return (
    <section aria-label={title} className={`flex min-w-0 flex-col ${className}`}>
      {/* 배지 높이는 경로 줄(PathBar, 28px)과 같은 자리다. 아래 줄들은 32px 아래에서 시작한다. */}
      <div className={`mb-1 flex h-7 shrink-0 items-center justify-between ${hasNext ? 'pr-6' : ''}`}>
        <h2 className={badge.badgeClassName ?? FRAME_BADGE_CLASS} style={badge.badgeStyle}>{title}</h2>
        {action}
      </div>
      {scroll ? <div className="relative shrink-0" style={{ height: scroll.listHeight }}><ScrollArea overlay viewportRef={viewportRef} scrollLabel={`${title} 목록`} className="h-full" contentClassName="min-h-full">{list}</ScrollArea></div> : list}
    </section>
  )
}

// 선 칸. 자세히 칸에 크게 볼 수 있는 줄이면 키보드로도 고를 수 있게 버튼이 된다(누름은 줄이 받는다).
function FlowCell({ label, isPicked, isPickable, children }: { label: string; isPicked: boolean; isPickable: boolean; children: ReactNode }) {
  if (!isPickable) return <div data-flow-line className="h-full min-w-0 flex-1">{children}</div>
  return <button type="button" data-flow-line aria-label={label} aria-pressed={isPicked} className="block h-full min-w-0 flex-1 cursor-pointer border-0 bg-transparent p-0 focus-visible:outline focus-visible:outline-ui-white">{children}</button>
}
