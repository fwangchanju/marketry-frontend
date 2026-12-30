import { useId, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useElementSize } from '@/hooks/useElementSize'
import { flowScale, spreadLabels } from '@/utils/flowCompare'
import { toPctSigned } from '@/utils/format'
import { scaleLines, type TrendLine } from '@/utils/trendLines'

const PLOT_LEFT = 48
const PLOT_TOP = 12
const PLOT_BOTTOM = 26
// 오른쪽 이름과 등락률의 자리.
const LABEL_WIDTH = 220
const LABEL_GAP = 24
// 이름과 등락률의 글자 크기(2026-12-30 사용자 지시로 14에서 키움). GRAPH의 큰 선 그래프(FlowCompareChart)와 같게 둔다.
const LABEL_FONT = 18
// 세로 점선 옆 이름과 값의 글자 크기.
const CURSOR_FONT = 16
const CURSOR_LABEL_GAP = 21
const CURSOR_LABEL_WIDTH = 195
const DATE_GAP = 46
const DATE_BADGE_WIDTH = 46
const DATE_BADGE_HEIGHT = 18
// 마우스에서 이 거리 안에 있는 선을 고른 것으로 본다.
const PICK_DISTANCE = 14
// 고른 그룹이 있을 때 나머지 그룹의 선과 이름의 진하기. 색은 살리고 옅게만 한다(2026-12-30 사용자 결정).
const DIMMED_OPACITY = 0.25
const DIMMED_LABEL_OPACITY = 0.35
const NAME_MAX = 8
const shortName = (name: string) => (name.length > NAME_MAX ? `${name.slice(0, NAME_MAX - 1)}…` : name)

export interface TrendChartLine extends TrendLine {
  color: string
  isDashed: boolean
}

interface Props {
  lines: readonly TrendChartLine[]
  // 첫 이름은 기준(0%)이고, 그 뒤로 거래일마다 하나씩이다.
  labels: readonly string[]
  // 세로선을 세울 칸. CALENDAR에서 누른 날짜다.
  markedSlot: number | null
  rateInk: (value: number) => string
  // 눌러서 고정한 그룹.
  pinnedNames: readonly string[]
  onPin: (names: readonly string[]) => void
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

function Plot({ lines, labels, markedSlot, rateInk, pinnedNames, onPin, width, height }: Props & { width: number; height: number }) {
  const [cursor, setCursor] = useState<{ slot: number | null; name: string | null }>({ slot: null, name: null })
  const clipId = useId()
  const right = width - LABEL_WIDTH
  const bottom = height - PLOT_BOTTOM
  const plot = useMemo(() => {
    const { low, high, ticks } = flowScale(scaleLines(lines).map(line => line.values))
    const xOf = (slot: number) => PLOT_LEFT + (slot / Math.max(1, labels.length - 1)) * (right - PLOT_LEFT)
    const yOf = (value: number) => PLOT_TOP + ((high - value) / (high - low)) * (bottom - PLOT_TOP)
    // 눈금 밖으로 나간 선은 그래프 끝에서 잘리고, 이름과 점선 옆 값은 그 끝에 둔다.
    const clampY = (y: number) => Math.min(bottom, Math.max(PLOT_TOP, y))
    const paths = lines.map(line => `M${line.values.map((value, slot) => `${xOf(slot).toFixed(1)} ${yOf(value).toFixed(1)}`).join('L')}`)
    const ends = lines.map(line => line.values[line.values.length - 1])
    return { ticks, xOf, yOf, clampY, paths, ends, labelYs: spreadLabels(ends.map(end => clampY(yOf(end))), LABEL_GAP, PLOT_TOP + 4, bottom - 4) }
  }, [lines, labels.length, right, bottom])
  const { ticks, xOf, yOf, clampY, paths, ends, labelYs } = plot
  // 고정한 그룹이 있으면 다른 그룹에 마우스를 올려도 바뀌지 않는다.
  const focused = pinnedNames.length > 0 ? pinnedNames : cursor.name === null ? [] : [cursor.name]
  const slot = cursor.slot !== null && cursor.slot < labels.length ? cursor.slot : null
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
    const at = Math.round((x - PLOT_LEFT) / (right - PLOT_LEFT) * (labels.length - 1))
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
  const togglePin = (name: string | null) => onPin(name === null ? [] : pinnedNames.includes(name) ? pinnedNames.filter(pinned => pinned !== name) : [...pinnedNames, name])

  const dates: number[] = []
  labels.forEach((_, index) => {
    const isCovered = [markedSlot, slot].some(at => at !== null && Math.abs(xOf(index) - xOf(at)) < DATE_GAP - 2)
    if (isCovered || (dates.length > 0 && xOf(index) - xOf(dates[dates.length - 1]) < DATE_GAP)) return
    dates.push(index)
  })
  const cursorLines = slot === null ? [] : lines.filter(line => line.isIndex || focused.includes(line.name))
  const cursorX = slot === null ? 0 : xOf(slot)
  const isLeft = cursorX + CURSOR_LABEL_WIDTH > right
  const cursorYs = slot === null ? [] : spreadLabels(cursorLines.map(line => clampY(yOf(line.values[slot]))), CURSOR_LABEL_GAP, PLOT_TOP + 6, bottom - 6)
  const badge = (at: number, line: string, fill: string, dash?: string) => (
    <>
      <path d={`M${xOf(at)} ${PLOT_TOP}V${height - DATE_BADGE_HEIGHT - 2}`} stroke={line} strokeDasharray={dash} />
      <rect x={xOf(at) - DATE_BADGE_WIDTH / 2} y={height - DATE_BADGE_HEIGHT - 2} width={DATE_BADGE_WIDTH} height={DATE_BADGE_HEIGHT} fill={fill} />
      <text x={xOf(at)} y={height - 6.5} textAnchor="middle" fontSize={12} fill="var(--ui-white)">{labels[at]}</text>
    </>
  )
  return (
    <svg
      width={width}
      height={height}
      role="group"
      aria-label="그룹 누적 등락률 그래프"
      className="block text-[13px] tabular-nums"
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
          <text x={PLOT_LEFT - 8} y={yOf(tick) + 4} textAnchor="end" fontSize={12}>{`${tick > 0 ? '+' : ''}${tick}%`}</text>
        </g>
      ))}
      <path d={`M${PLOT_LEFT} ${yOf(0)}H${right}`} stroke="var(--ui-muted)" strokeDasharray="2 3" />
      <clipPath id={clipId}><rect x={PLOT_LEFT} y={PLOT_TOP} width={right - PLOT_LEFT} height={bottom - PLOT_TOP} /></clipPath>
      <g clipPath={`url(#${clipId})`}>{order.map(index => {
        const line = lines[index]
        return <path key={line.name} data-trend-line={line.name} d={paths[index]} fill="none" stroke={line.color} strokeOpacity={isDimmed(line) ? DIMMED_OPACITY : 1} strokeWidth={widthOf(line)} strokeDasharray={line.isDashed ? '2.5 2.5' : undefined} strokeLinejoin="round" />
      })}</g>
      {dates.map(index => <text key={index} x={xOf(index)} y={height - 7} textAnchor="middle">{labels[index]}</text>)}
      {markedSlot !== null && <g data-trend-marked>{badge(markedSlot, 'var(--brand)', 'var(--brand-surface)')}</g>}
      {lines.map((line, index) => (
        <g
          key={line.name}
          data-trend-name={line.name}
          role="button"
          tabIndex={0}
          aria-pressed={pinnedNames.includes(line.name)}
          aria-label={`${line.name} ${toPctSigned(ends[index], 1)}`}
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
          <rect x={right + 7} y={labelYs[index] - LABEL_GAP / 2} width={LABEL_WIDTH - 7} height={LABEL_GAP} rx={3} fill={focused.includes(line.name) || line.name === cursor.name ? 'color-mix(in srgb, var(--ui-panel) 95%, var(--ui-white))' : 'transparent'} className="group-focus-visible:stroke-[var(--brand)]" />
          <text x={right + 12} y={labelYs[index] + 6.5} fontSize={LABEL_FONT} fontWeight={700} fill={line.color}>{shortName(line.name)}{isOutside(ends[index]) && (ends[index] > 0 ? ' ↑' : ' ↓')}</text>
          <text x={width - 5} y={labelYs[index] + 6.5} textAnchor="end" fontSize={LABEL_FONT} fontWeight={700} fill={rateInk(ends[index])}>{toPctSigned(ends[index], 1)}</text>
        </g>
      ))}
      {slot !== null && (
        <g pointerEvents="none">
          {badge(slot, 'var(--ui-control-hover)', 'var(--ui-control)', '2 2')}
          {cursorLines.map((line, index) => (
            <g key={line.name} fill={line.color}>
              {!isOutside(line.values[slot]) && <circle cx={cursorX} cy={yOf(line.values[slot])} r={3.5} />}
              <text x={cursorX + (isLeft ? -9 : 9)} y={cursorYs[index] + 5.5} textAnchor={isLeft ? 'end' : 'start'} fontSize={CURSOR_FONT} fontWeight={700} stroke="var(--ui-background)" strokeWidth={5} strokeLinejoin="round" paintOrder="stroke">{`${line.name} ${toPctSigned(line.values[slot], 1)}`}</text>
            </g>
          ))}
        </g>
      )}
    </svg>
  )
}
