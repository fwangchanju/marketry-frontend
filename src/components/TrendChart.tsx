import { useId, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { useElementSize } from '@/hooks/useElementSize'
import { AXIS_BADGE_HEIGHT, AXIS_BASELINE, AXIS_CENTER, AXIS_FONT, AXIS_HEIGHT, LINE_LABEL_FONT, LINE_LABEL_WEIGHT } from '@/utils/chartAxis'
import { flowScale, rateTicks, spreadLabels } from '@/utils/flowCompare'
import { dateWithWeekday, toPctSigned } from '@/utils/format'
import type { TrendLine } from '@/utils/trendLines'

// 첫 날짜(전월)를 가운데로 맞출 글자 반만큼의 자리. 세로축 숫자는 두지 않는다(2026-12-30 사용자 지시, 등락률은 오른쪽 이름 옆에 있다).
const PLOT_LEFT = 20
const PLOT_TOP = 12
const PLOT_BOTTOM = AXIS_HEIGHT
// 오른쪽 이름과 등락률의 자리.
const LABEL_WIDTH = 196
// 이름 줄의 높이. 줄 간격(LABEL_GAP)보다 낮아 줄과 줄 사이에 끌 수 있는 빈칸이 남는다.
const LABEL_ROW = 18
const LABEL_GAP = 24
const CURSOR_LABEL_GAP = 21
const CURSOR_LABEL_WIDTH = 195
// 가로축 날짜는 CHART(StockCandleChart)와 같다(2026-12-30 사용자 지시). 그달 첫 거래일은 `12월`, 나머지는 `9일`이다.
const DATE_GAP = 36
const DATE_BADGE_WIDTH = 118
const BASE_BADGE_WIDTH = 40
// 마우스에서 이 거리 안에 있는 선을 고른 것으로 본다.
const PICK_DISTANCE = 14
// 고른 그룹이 있을 때 나머지 그룹의 선과 이름의 진하기. 색은 살리고 옅게만 한다(2026-12-30 사용자 결정).
const DIMMED_OPACITY = 0.25
const DIMMED_LABEL_OPACITY = 0.35
// 이만큼(px) 끌면 세로 간격이 약 2.7배가 된다.
const ZOOM_DRAG = 160
const MAX_ZOOM = 10
const NAME_MAX = 8
const shortName = (name: string) => (name.length > NAME_MAX ? `${name.slice(0, NAME_MAX - 1)}…` : name)

export interface TrendChartLine extends TrendLine {
  color: string
  isDashed: boolean
}

interface Props {
  lines: readonly TrendChartLine[]
  // 그달의 거래일. 선의 첫 칸은 전월 기준(0%)이고, 그 뒤로 거래일마다 한 칸이다.
  dates: readonly string[]
  // 세로선을 세울 칸. CALENDAR에서 누른 날짜다.
  markedSlot: number | null
  rateInk: (value: number) => string
  // 눌러서 고정한 그룹.
  pinnedNames: readonly string[]
  onPin: (names: readonly string[]) => void
  // 오른쪽 그룹명을 우클릭했을 때. 자리는 그 이름 줄의 왼쪽 위다.
  onOpenStocks: (name: string, anchor: { left: number; top: number }) => void
}

// 한 국가의 그룹을 겹친 누적 등락률 선. 마우스를 올린 그룹만 진하게 남고, 누르면 고정된다. 여러 그룹을 고정할 수 있고, 다시 누르면 하나씩, 빈 곳을 누르면 모두 풀린다(2026-12-30 사용자 결정).
export default function TrendChart(props: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const { width, height } = useElementSize(ref)
  return (
    <div ref={ref} data-trend-chart className="h-full w-full overflow-hidden">
      {width > PLOT_LEFT + LABEL_WIDTH && height > PLOT_TOP + PLOT_BOTTOM && <Plot {...props} width={width} height={height} />}
    </div>
  )
}

function Plot({ lines, dates, markedSlot, rateInk, pinnedNames, onPin, onOpenStocks, width, height }: Props & { width: number; height: number }) {
  const [cursor, setCursor] = useState<{ slot: number | null; name: string | null }>({ slot: null, name: null })
  // 이름 줄 사이를 끌어 세로로 벌린 정도(2026-12-30 사용자 지시). 저장하지 않고, 단계·기간·국가를 바꾸면 처음으로 돌아온다.
  const [zoom, setZoom] = useState(1)
  const drag = useRef<{ y: number; zoom: number } | null>(null)
  const clipId = useId()
  const right = width - LABEL_WIDTH
  const bottom = height - PLOT_BOTTOM
  // 처음(1)에는 모든 선이 들어온다. 더 줄여도 빈 자리만 생기므로 거기서 멈춘다.
  const zoomTo = (next: number) => setZoom(Math.min(MAX_ZOOM, Math.max(1, next)))
  const plot = useMemo(() => {
    // 벌려도 0%는 제자리에 있다.
    const full = flowScale(lines.map(line => line.values))
    const low = full.low / zoom
    const high = full.high / zoom
    const ticks = rateTicks(low, high)
    const xOf = (slot: number) => PLOT_LEFT + (slot / Math.max(1, dates.length)) * (right - PLOT_LEFT)
    const yOf = (value: number) => PLOT_TOP + ((high - value) / (high - low)) * (bottom - PLOT_TOP)
    // 눈금 밖으로 나간 선은 그래프 끝에서 잘리고, 이름과 점선 옆 값은 그 끝에 둔다.
    const clampY = (y: number) => Math.min(bottom, Math.max(PLOT_TOP, y))
    const paths = lines.map(line => `M${line.values.map((value, slot) => `${xOf(slot).toFixed(1)} ${yOf(value).toFixed(1)}`).join('L')}`)
    const ends = lines.map(line => line.values[line.values.length - 1])
    return { ticks, xOf, yOf, clampY, paths, ends, labelYs: spreadLabels(ends.map(end => clampY(yOf(end))), LABEL_GAP, PLOT_TOP + 4, bottom - 4) }
  }, [lines, zoom, dates.length, right, bottom])
  const { ticks, xOf, yOf, clampY, paths, ends, labelYs } = plot
  // 고정한 그룹이 있으면 다른 그룹에 마우스를 올려도 바뀌지 않는다.
  const focused = pinnedNames.length > 0 ? pinnedNames : cursor.name === null ? [] : [cursor.name]
  const slot = cursor.slot !== null && cursor.slot <= dates.length ? cursor.slot : null
  const isDimmed = (line: TrendChartLine) => focused.length > 0 && !focused.includes(line.name) && !line.isIndex
  const widthOf = (line: TrendChartLine) => line.isIndex || focused.includes(line.name) ? 2.2 : 1.2
  const isOutside = (value: number) => clampY(yOf(value)) !== yOf(value)
  // 진한 선이 위에 오게 옅은 선부터 그린다.
  const order = lines.map((_, index) => index).sort((a, b) => widthOf(lines[a]) - widthOf(lines[b]))

  const pointAt = (event: MouseEvent<SVGSVGElement>) => {
    const label = (event.target as Element).closest<SVGElement>('[data-trend-name]')
    if (label) return { slot: null, name: label.dataset.trendName ?? null }
    const box = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - box.left
    const y = event.clientY - box.top
    if (x < PLOT_LEFT || x > right || y < PLOT_TOP || y > bottom) return { slot: null, name: null }
    const at = Math.round((x - PLOT_LEFT) / (right - PLOT_LEFT) * dates.length)
    let name: string | null = null
    let nearest = PICK_DISTANCE
    for (const line of lines) {
      const distance = Math.abs(yOf(line.values[at]) - y)
      if (distance < nearest) {
        nearest = distance
        name = line.name
      }
    }
    return { slot: at, name }
  }
  // 이름 줄 사이를 위로 끌면 벌어지고 아래로 끌면 줄어든다.
  const dragAxis = (event: PointerEvent<SVGRectElement>) => {
    if (drag.current) zoomTo(drag.current.zoom * Math.exp((drag.current.y - event.clientY) / ZOOM_DRAG))
  }
  const endDrag = () => { drag.current = null }
  const togglePin = (name: string | null) => onPin(name === null ? [] : pinnedNames.includes(name) ? pinnedNames.filter(pinned => pinned !== name) : [...pinnedNames, name])

  const axisLabel = (at: number) => at === 0 ? '전월' : at === 1 ? `${Number(dates[0].slice(5, 7))}월` : `${Number(dates[at - 1].slice(8))}일`
  const badgeWidth = (at: number) => at === 0 ? BASE_BADGE_WIDTH : DATE_BADGE_WIDTH
  // 배지가 그래프 밖으로 나가지 않게 한다.
  const badgeX = (at: number) => Math.min(width - badgeWidth(at) / 2, Math.max(badgeWidth(at) / 2, xOf(at)))
  // 자리가 좁으면 날짜를 건너뛴다. 달은 한 번만 적으므로 `전월`보다 먼저 남긴다.
  const shownSlots: number[] = []
  for (let at = xOf(1) - xOf(0) < DATE_GAP ? 1 : 0; at <= dates.length; at++) {
    if (shownSlots.length === 0 || xOf(at) - xOf(shownSlots[shownSlots.length - 1]) >= DATE_GAP) shownSlots.push(at)
  }
  const axisSlots = shownSlots.filter(index => ![markedSlot, slot].some(at => at !== null && Math.abs(xOf(index) - badgeX(at)) < (badgeWidth(at) + DATE_GAP) / 2))
  const cursorLines = slot === null ? [] : lines.filter(line => line.isIndex || focused.includes(line.name))
  const cursorX = slot === null ? 0 : xOf(slot)
  const isLeft = cursorX + CURSOR_LABEL_WIDTH > right
  const cursorYs = slot === null ? [] : spreadLabels(cursorLines.map(line => clampY(yOf(line.values[slot]))), CURSOR_LABEL_GAP, PLOT_TOP + 6, bottom - 6)
  const badge = (at: number, line: string, fill: string, dash?: string) => (
    <>
      <path d={`M${xOf(at)} ${PLOT_TOP}V${height - AXIS_CENTER - AXIS_BADGE_HEIGHT / 2}`} stroke={line} strokeDasharray={dash} />
      <rect x={badgeX(at) - badgeWidth(at) / 2} y={height - AXIS_CENTER - AXIS_BADGE_HEIGHT / 2} width={badgeWidth(at)} height={AXIS_BADGE_HEIGHT} fill={fill} />
      <text x={badgeX(at)} y={height - AXIS_CENTER + AXIS_BASELINE} textAnchor="middle" fontSize={AXIS_FONT} fill="var(--ui-white)">{at === 0 ? axisLabel(0) : dateWithWeekday(dates[at - 1])}</text>
    </>
  )
  return (
    <svg
      width={width}
      height={height}
      role="group"
      aria-label="그룹 누적 등락률 그래프"
      className="block text-[13px] tabular-nums select-none"
      fill="var(--ui-muted)"
      onMouseMove={event => {
        const next = pointAt(event)
        setCursor(current => current.slot === next.slot && current.name === next.name ? current : next)
      }}
      onMouseLeave={() => setCursor({ slot: null, name: null })}
      onClick={event => togglePin(pointAt(event).name)}
    >
      <rect width={width} height={height} fill="transparent" />
      {ticks.map(tick => (
        <g key={tick}>
          <path d={`M${PLOT_LEFT} ${yOf(tick)}H${right}`} stroke="var(--ui-white)" strokeOpacity={0.1} />
        </g>
      ))}
      <path d={`M${PLOT_LEFT} ${yOf(0)}H${right}`} stroke="var(--ui-muted)" strokeDasharray="2 3" />
      <clipPath id={clipId}><rect x={PLOT_LEFT} y={PLOT_TOP} width={right - PLOT_LEFT} height={bottom - PLOT_TOP} /></clipPath>
      <g clipPath={`url(#${clipId})`}>{order.map(index => {
        const line = lines[index]
        return <path key={line.name} data-trend-line={line.name} d={paths[index]} fill="none" stroke={line.color} strokeOpacity={isDimmed(line) ? DIMMED_OPACITY : 1} strokeWidth={widthOf(line)} strokeDasharray={line.isDashed ? '2.5 2.5' : undefined} strokeLinejoin="round" />
      })}</g>
      {axisSlots.map(index => <text key={index} x={xOf(index)} y={height - AXIS_CENTER + AXIS_BASELINE} textAnchor="middle" fontSize={AXIS_FONT} fontWeight={index === 1 ? 700 : undefined}>{axisLabel(index)}</text>)}
      {markedSlot !== null && <g data-trend-marked>{badge(markedSlot, 'var(--brand)', 'var(--brand-surface)')}</g>}
      {/* 이름 줄 사이의 빈칸. 마우스를 올리면 위아래 화살표가 되고, 끌면 세로 간격이 바뀐다(2026-12-30 사용자 지시). */}
      <rect
        data-trend-axis
        x={right + 7}
        width={LABEL_WIDTH - 7}
        height={height}
        fill="transparent"
        role="slider"
        tabIndex={0}
        aria-label="세로 간격"
        aria-orientation="vertical"
        aria-valuenow={Math.round(zoom * 100)}
        aria-valuetext={`${Math.round(zoom * 100)}%`}
        className="cursor-ns-resize touch-none outline-none focus-visible:stroke-[var(--brand)]"
        onPointerDown={event => {
          if (event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = { y: event.clientY, zoom }
        }}
        onPointerMove={dragAxis}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        // 끌고 놓거나 줄 사이를 잘못 눌러도 고정한 그룹이 풀리지 않게 한다.
        onClick={event => event.stopPropagation()}
        onDoubleClick={() => setZoom(1)}
        onKeyDown={event => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
          event.preventDefault()
          zoomTo(zoom * (event.key === 'ArrowUp' ? 1.2 : 1 / 1.2))
        }}
      />
      {lines.map((line, index) => (
        <g
          key={line.name}
          data-trend-name={line.name}
          role="button"
          tabIndex={0}
          aria-pressed={pinnedNames.includes(line.name)}
          aria-label={`${line.name} ${toPctSigned(ends[index], 1)}`}
          // 지수는 종목이 없어 창을 열지 않는다.
          onContextMenu={line.isIndex ? undefined : event => {
            event.preventDefault()
            // 묶음에는 선 끝의 점도 들어 있어 이름 줄의 바탕으로 잰다.
            const { left, top } = (event.currentTarget.querySelector('rect') ?? event.currentTarget).getBoundingClientRect()
            onOpenStocks(line.name, { left, top })
          }}
          onKeyDown={event => {
            if (event.key !== 'Enter' && event.key !== ' ') return
            event.preventDefault()
            togglePin(line.name)
          }}
          // 옅어진 이름도 마우스를 올리면 진해져, 누르면 더해질 그룹이 보인다.
          opacity={isDimmed(line) && line.name !== cursor.name ? DIMMED_LABEL_OPACITY : 1}
          className="group cursor-pointer outline-none"
        >
          {!isOutside(ends[index]) && <circle cx={right} cy={yOf(ends[index])} r={3.2} fill={line.color} />}
          {/* 사이트 버튼의 호버 회색은 밝아서 빨간 숫자와 회색 이름이 묻힌다. 설정창 바탕색을 쓴다. */}
          <rect x={right + 7} y={labelYs[index] - LABEL_ROW / 2} width={LABEL_WIDTH - 7} height={LABEL_ROW} rx={3} fill={focused.includes(line.name) || line.name === cursor.name ? 'color-mix(in srgb, var(--ui-panel) 95%, var(--ui-white))' : 'transparent'} className="group-focus-visible:stroke-[var(--brand)]" />
          <text x={right + 12} y={labelYs[index] + 5.5} fontSize={LINE_LABEL_FONT} fontWeight={LINE_LABEL_WEIGHT} fill={line.color}>{shortName(line.name)}{isOutside(ends[index]) && (ends[index] > 0 ? ' ↑' : ' ↓')}</text>
          <text x={width - 5} y={labelYs[index] + 5.5} textAnchor="end" fontSize={LINE_LABEL_FONT} fontWeight={LINE_LABEL_WEIGHT} fill={rateInk(ends[index])}>{toPctSigned(ends[index], 1)}</text>
        </g>
      ))}
      {slot !== null && (
        <g pointerEvents="none">
          {badge(slot, 'var(--ui-control-hover)', 'var(--ui-control)', '2 2')}
          {cursorLines.map((line, index) => (
            <g key={line.name} fill={line.color}>
              {!isOutside(line.values[slot]) && <circle cx={cursorX} cy={yOf(line.values[slot])} r={3.5} />}
              <text x={cursorX + (isLeft ? -9 : 9)} y={cursorYs[index] + 5.5} textAnchor={isLeft ? 'end' : 'start'} fontSize={LINE_LABEL_FONT} fontWeight={LINE_LABEL_WEIGHT} stroke="var(--ui-background)" strokeWidth={5} strokeLinejoin="round" paintOrder="stroke">{`${line.name} ${toPctSigned(line.values[slot], 1)}`}</text>
            </g>
          ))}
        </g>
      )}
    </svg>
  )
}
