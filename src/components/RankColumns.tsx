import { useLayoutEffect, useRef } from 'react'
import EmptyMessage, { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import {
  resolveHeatmapColor,
  resolveHeatmapExtremeColor,
  type ColorScaleConfig,
} from '@/utils/heatmapColorScale'
import { RANK_AXIS_BREAK_CUT_PX, RANK_AXIS_BREAK_BRIDGE_PX, RANK_AXIS_BREAK_GAP_PX, rankAxisBreakAt, rankAxisMagnitude } from '@/utils/rankAxis'

export interface RankColumnItem {
  key: string
  sectorName: string
  value: number
  isReference?: boolean
  // 추려서 보여줄 때 상위·하위 사이에 들어가는 "… 외 N개" 칸 — 막대와 숫자가 없고 누를 수 없다.
  hiddenCount?: number
}

export interface RankColumnsChart {
  rankedItems: RankColumnItem[]
  axisMax: number
}

const NAME_BAND_HEIGHT = 112
const LEFT_GUTTER = 40

function toValueLabel(value: number): string {
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(1)}`
}

// 모든 모드에서 숫자는 16px로 표시하고, SVG 영역만 회전한 글자 크기에 맞춘다.
function RankColumnValue({ value, color, heightPercent, axisGapPx = 0 }: { value: number; color: string; heightPercent: number; axisGapPx?: number }) {
  const svgRef = useRef<SVGSVGElement>(null)
  const textRef = useRef<SVGTextElement>(null)
  const label = toValueLabel(value)

  useLayoutEffect(() => {
    let active = true
    const fit = () => {
      if (!active || !svgRef.current || !textRef.current) return
      const box = textRef.current.getBBox()
      if (box.width === 0 || box.height === 0) return
      const corners = [
        [box.x, box.y], [box.x + box.width, box.y],
        [box.x, box.y + box.height], [box.x + box.width, box.y + box.height],
      ].map(([x, y]) => [(x + y) / Math.SQRT2, (y - x) / Math.SQRT2])
      const left = Math.min(...corners.map(([x]) => x))
      const top = Math.min(...corners.map(([, y]) => y))
      const size = (box.width + box.height) / Math.SQRT2
      svgRef.current.setAttribute('viewBox', `${left} ${top} ${size} ${size}`)
      svgRef.current.style.width = `${size}px`
      svgRef.current.style.height = `${size}px`
    }
    fit()
    void document.fonts.ready.then(fit)
    return () => { active = false }
  }, [label])

  return (
    <svg
      ref={svgRef}
      className="absolute left-1/2 -translate-x-1/2 overflow-visible font-bold"
      style={{ width: 60, height: 60, bottom: `calc(${heightPercent}% + ${6 + axisGapPx}px)` }}
      viewBox="0 -100 100 100"
      role="img"
      aria-label={label}
    >
      <text ref={textRef} x="0" y="0" transform="rotate(-45)" fill={color} style={{ fontSize: 16 }}>{label}</text>
    </svg>
  )
}

// 지수 참조 막대의 key(GraphScreen이 정한다) → 시장
export type RankIndexMarket = 'KOSPI' | 'KOSDAQ' | 'NIKKEI225' | 'SP500' | 'TAIEX'
const INDEX_MARKET_BY_KEY: Record<string, RankIndexMarket> = {
  'market-index:KOSPI': 'KOSPI',
  'market-index:KOSDAQ': 'KOSDAQ',
  'market-index:NIKKEI225': 'NIKKEI225',
  'market-index:SP500': 'SP500',
  'market-index:TAIEX': 'TAIEX',
}

// 막대는 절댓값만큼 위로 자라고, 부호는 색과 값으로 구분한다. 항목명은 아래에 45도 사선으로 모은다.
export default function RankColumns({
  chart,
  highlightColor,
  colorScale,
  onSelectSector,
  onSelectIndex,
  applyAxisBreak = false,
}: {
  chart: RankColumnsChart
  highlightColor: string
  colorScale: ColorScaleConfig
  onSelectSector?: (sectorName: string) => void
  // 코스피·코스닥 지수 참조 막대를 눌렀을 때 — 주면 그 막대도 눌러서 이동할 수 있다.
  onSelectIndex?: (market: RankIndexMarket) => void
  applyAxisBreak?: boolean
}) {
  const items = chart.rankedItems
  if (items.length === 0) {
    return (
      <div className="relative min-h-0 w-full flex-1">
        <EmptyMessage message={EMPTY_DATA_MESSAGE} topClass="top-0" />
      </div>
    )
  }
  const axisBreakAt = applyAxisBreak ? rankAxisBreakAt(items) : 0
  const displayMagnitudes = items.filter(item => item.hiddenCount === undefined).map(item => {
    const magnitude = Math.abs(item.value)
    return axisBreakAt > 0 && item.sectorName === '신규 상장' && Math.abs(item.value) > axisBreakAt ? rankAxisMagnitude(magnitude, axisBreakAt) : magnitude
  })
  const hasAnyAxisBreak = axisBreakAt > 0 && items.some(item => item.hiddenCount === undefined && item.sectorName === '신규 상장' && Math.abs(item.value) > axisBreakAt)
  const displayAxisMax = Math.ceil(Math.max(1, ...displayMagnitudes) * 2) / 2
  const axisMax = Math.max(displayAxisMax, 0.5)
  // 최소 폭을 강제하지 않고 설정창을 뺀 실제 가용 폭을 모든 항목에 균등 배분한다.
  const columnsStyle = { gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }

  return (
    <div
      className="flex min-h-0 min-w-0 w-full flex-1 flex-col text-[16px]"
      style={{ paddingLeft: LEFT_GUTTER, containerType: 'inline-size' }}
    >
      <div className="relative min-h-[110px] flex-1" style={{ paddingTop: 64 }}>
        <div className="relative h-full w-full">
          <div className="absolute inset-0 grid" style={{ ...columnsStyle, top: hasAnyAxisBreak ? RANK_AXIS_BREAK_GAP_PX : 0 }}>
            {items.map(item => {
              if (item.hiddenCount !== undefined) {
                return (
                  <div key={item.key} className="relative h-full min-w-0">
                    <span aria-hidden="true" className="absolute bottom-0 left-1/2 -translate-x-1/2 font-bold leading-none text-ui-muted">⋯</span>
                  </div>
                )
              }
              const magnitude = Math.abs(item.value)
              const hasAxisBreak = axisBreakAt > 0 && item.sectorName === '신규 상장' && Math.abs(item.value) > axisBreakAt
              const primaryHeightPercent = ((hasAxisBreak ? axisBreakAt : magnitude) / axisMax) * 100
              const compressedMagnitude = hasAxisBreak ? rankAxisMagnitude(magnitude, axisBreakAt) : magnitude
              const tailHeightPercent = hasAxisBreak ? ((compressedMagnitude - axisBreakAt) / axisMax) * 100 : 0
              const heightPercent = (compressedMagnitude / axisMax) * 100
              return (
                <div key={item.key} className="relative h-full min-w-0" style={{ containerType: 'inline-size' }}>
                  <div
                    className={`absolute bottom-0 left-[18%] right-[18%] border border-ui-control ${hasAxisBreak ? 'rounded-b-sm' : 'rounded-sm'}`}
                    style={{
                      backgroundColor: item.isReference ? highlightColor : resolveHeatmapColor(item.value, colorScale),
                      height: `${primaryHeightPercent}%`,
                    }}
                  />
                  {hasAxisBreak && (
                    <>
                      <div
                        aria-hidden="true"
                        className="absolute left-[18%] right-[18%] border border-ui-control"
                        style={{
                          bottom: `calc(${primaryHeightPercent}% + ${RANK_AXIS_BREAK_CUT_PX}px)`,
                          height: RANK_AXIS_BREAK_BRIDGE_PX,
                          backgroundColor: item.isReference ? highlightColor : resolveHeatmapColor(item.value, colorScale),
                        }}
                      />
                      <div
                        aria-hidden="true"
                        className="absolute left-[18%] right-[18%] rounded-t-sm border border-ui-control"
                        style={{
                          bottom: `calc(${primaryHeightPercent}% + ${RANK_AXIS_BREAK_GAP_PX}px)`,
                          height: `${tailHeightPercent}%`,
                          backgroundColor: item.isReference ? highlightColor : resolveHeatmapColor(item.value, colorScale),
                        }}
                      />
                    </>
                  )}
                  <RankColumnValue
                    value={item.value}
                    color={resolveHeatmapExtremeColor(item.value, colorScale)}
                    heightPercent={heightPercent}
                    axisGapPx={hasAxisBreak ? RANK_AXIS_BREAK_GAP_PX : 0}
                  />
                </div>
              )
            })}
          </div>
        </div>
      </div>
      <div className="relative shrink-0 border-t border-ui-white/20" style={{ height: NAME_BAND_HEIGHT }}>
        <div className="absolute inset-0 grid" style={columnsStyle}>
          {items.map(item => {
            const indexMarket = item.isReference ? INDEX_MARKET_BY_KEY[item.key] : undefined
            const selectable = item.hiddenCount === undefined && (item.isReference ? onSelectIndex !== undefined && indexMarket !== undefined : onSelectSector !== undefined)
            const nameClassName = 'absolute left-1/2 top-1.5 w-max max-w-[145px] truncate whitespace-nowrap px-1 text-right font-bold'
            const nameStyle = {
              transform: 'translateX(-100%) rotate(-45deg)',
              transformOrigin: 'top right',
              color: item.isReference ? highlightColor : item.hiddenCount !== undefined ? 'var(--ui-muted)' : 'var(--ui-white)',
            }
            return (
              <div key={item.key} className="relative min-w-0">
                {selectable ? (
                  <button
                    type="button"
                    className={`${nameClassName} cursor-pointer appearance-none border-0 bg-transparent transition-colors hover:bg-ui-white/35 focus-visible:outline focus-visible:outline-ui-white`}
                    style={nameStyle}
                    onClick={() => (indexMarket ? onSelectIndex?.(indexMarket) : onSelectSector?.(item.sectorName))}
                  >
                    {item.sectorName}
                  </button>
                ) : (
                  <span className={nameClassName} style={nameStyle}>{item.hiddenCount !== undefined ? `외 ${item.hiddenCount}개` : item.sectorName}</span>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
