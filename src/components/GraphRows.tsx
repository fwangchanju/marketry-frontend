import type { ReactNode } from 'react'
import { ChevronRightIcon } from '@/components/icons/AppIcons'
import FlowLine from '@/components/FlowLine'
import type { RankColumnItem } from '@/utils/rankItems'
import RankBarTrack from '@/components/RankBarTrack'
import type { FlowSeries } from '@/utils/dayFlow'
import { FRAME_BADGE_CLASS, type frameBadgeStyle } from '@/utils/frameBadge'
import { isLightColor, resolveHeatmapColor, resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { RANK_AXIS_BREAK_GAP_PX, buildRankAxis } from '@/utils/rankAxis'
import { toPctSigned } from '@/utils/format'

const DECIMALS = 1
const VALUE_WIDTH = 64

export interface GraphRow {
  // 두 칸이 같은 줄을 가리키는 값.
  key: string
  // 이 줄에 그릴 것이 없으면(생략 줄 옆 종목 칸 등) null이다. 줄 자리는 남긴다.
  item: RankColumnItem | null
  series?: FlowSeries
  onSelect?: () => void
  // 우클릭 그래프 창을 연다.
  onOpenMenu?: (point: { x: number; y: number }) => void
}

// PC GRAPH의 한 칸(그룹 또는 그룹 내 상위·하위종목). 막대와 선 모두 두 칸의 같은 줄이 나란히 오도록 줄 높이를 똑같이 나눈다.
export default function GraphRows({ title, badge, action, rows, hasNext = false, pinnedKey, hoveredKey, onHover, view, slotCount, colorScale, highlightColor, applyAxisBreak }: {
  title: string
  badge: ReturnType<typeof frameBadgeStyle>
  action?: ReactNode
  rows: GraphRow[]
  // 오른쪽에 칸이 더 있으면 칸 사이 24px을 줄 안쪽 여백으로 넣는다. 밝아진 줄이 칸 사이에서 끊기지 않는다.
  hasNext?: boolean
  // 우클릭 창이 떠 있는 줄.
  pinnedKey: string | null
  // 마우스를 올린 줄. 두 칸이 같은 값을 써서 그룹과 종목이 한 줄로 이어져 밝아진다(2026-12-24 사용자 결정).
  hoveredKey: string | null
  onHover: (key: string | null) => void
  view: 'bar' | 'flow'
  slotCount: number
  colorScale: ColorScaleConfig
  highlightColor: string
  applyAxisBreak: boolean
}) {
  const axis = buildRankAxis(rows.flatMap(row => (row.item ? [row.item] : [])), applyAxisBreak)
  const reservedWidth = VALUE_WIDTH + (axis.hasBreak ? RANK_AXIS_BREAK_GAP_PX : 0)
  return (
    <section aria-label={title} className="flex min-w-0 flex-1 flex-col">
      {/* 배지 높이는 경로 줄(PathBar, 28px)과 같은 자리다. 아래 줄들은 32px 아래에서 시작한다. */}
      <div className={`mb-1 flex h-7 shrink-0 items-center justify-between ${hasNext ? 'pr-6' : ''}`}>
        <h2 className={badge.badgeClassName ?? FRAME_BADGE_CLASS} style={badge.badgeStyle}>{title}</h2>
        {action}
      </div>
      <div className="flex min-h-0 flex-1 flex-col" onMouseLeave={() => onHover(null)}>
        {rows.map(row => {
          const { item } = row
          const rowClass = `relative flex max-h-[46px] min-h-[26px] flex-1 items-center gap-3 border-t border-ui-white/10 text-base ${hasNext ? 'pr-6' : ''}`
          if (item === null) return <div key={row.key} className={rowClass} onMouseEnter={() => onHover(null)} />
          if (item.hiddenCount !== undefined) return <div key={row.key} className={`${rowClass} text-ui-muted`} onMouseEnter={() => onHover(null)}><span role="img" aria-label={item.sectorName} className={`w-[134px] shrink-0 px-1 font-bold ${view === 'bar' ? 'text-right' : ''}`}>⋮</span></div>
          const nameClass = `min-w-0 max-w-full truncate px-1 font-bold ${view === 'bar' ? 'text-right' : 'text-left'}`
          const nameColor = item.isReference ? highlightColor : 'var(--ui-white)'
          const badgeColor = item.isReference ? highlightColor : resolveHeatmapColor(item.value, colorScale)
          return (
            <div
              key={row.key}
              data-graph-row={row.key}
              className={`${rowClass} ${pinnedKey === row.key || hoveredKey === row.key ? 'bg-ui-white/10' : ''}`}
              onMouseEnter={() => onHover(row.key)}
              onContextMenu={row.onOpenMenu && (event => {
                event.preventDefault()
                row.onOpenMenu?.({ x: event.clientX, y: event.clientY })
              })}
            >
              <div className={`flex w-[134px] shrink-0 ${view === 'bar' ? 'justify-end' : ''}`}>
                {row.onSelect ? (
                  <button type="button" onClick={row.onSelect} className={`${nameClass} cursor-pointer appearance-none border-0 bg-transparent hover:bg-ui-white/35 focus-visible:outline focus-visible:outline-ui-white`} style={{ color: nameColor }}>{item.sectorName}</button>
                ) : (
                  <span className={nameClass} style={{ color: nameColor }}>{item.sectorName}</span>
                )}
              </div>
              {view === 'bar' ? (
                <div className="relative h-[60%] max-h-[26px] min-w-0 flex-1">
                  <RankBarTrack item={item} bar={axis.barOf(item)} reservedWidth={reservedWidth} highlightColor={highlightColor} colorScale={colorScale} decimalPlaces={DECIMALS} />
                </div>
              ) : (
                <>
                  <div className="h-full min-w-0 flex-1">
                    <FlowLine
                      series={row.series}
                      slotCount={slotCount}
                      upColor={item.isReference ? highlightColor : resolveHeatmapExtremeColor(1, colorScale)}
                      downColor={item.isReference ? highlightColor : resolveHeatmapExtremeColor(-1, colorScale)}
                    />
                  </div>
                  <span className="mr-1 w-[66px] shrink-0 rounded-sm py-0.5 text-center text-[15px] font-bold tabular-nums" style={{ backgroundColor: badgeColor, color: badgeColor.startsWith('#') && isLightColor(badgeColor) ? 'var(--ui-surface)' : 'var(--ui-white)' }}>
                    {toPctSigned(item.value, DECIMALS)}
                  </span>
                </>
              )}
              {hasNext && !item.isReference && <ChevronRightIcon className="pointer-events-none absolute top-1/2 right-1 h-4 w-4 -translate-y-1/2 text-ui-muted" aria-hidden="true" />}
            </div>
          )
        })}
      </div>
    </section>
  )
}
