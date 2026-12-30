import { useId, useMemo, useRef, useSyncExternalStore } from 'react'
import { useElementSize } from '@/hooks/useElementSize'
import { AXIS_BADGE_HEIGHT, AXIS_BASELINE, AXIS_CENTER, AXIS_FONT, AXIS_HEIGHT, LINE_LABEL_FONT, LINE_LABEL_WEIGHT } from '@/utils/chartAxis'
import type { FlowSeries } from '@/utils/dayFlow'
import { flowScale, lastPointAt, spreadLabels, timeTicks, type FlowSlotStore } from '@/utils/flowCompare'
import { toValueLabel } from '@/utils/rankValueLabel'

export interface FlowCompareLine {
  key: string
  name: string
  series: FlowSeries
  // 점선을 세우지 않았을 때 보이는 등락률(줄의 숫자와 같은 값).
  value: number
  color: string
  // 같은 색의 선이 둘일 때 하나를 끊은 선으로 그린다.
  isDashed?: boolean
}

// 왼쪽에 세로축 퍼센트를 선과 겹치지 않게 두는 자리(2026-12-25 사용자 결정). 첫 시각(09:00)을 가운데로 맞출 글자 반만큼의 자리도 겸한다.
const PLOT_LEFT = 48
const TICK_GAP = 8
const PLOT_TOP = 12
const PLOT_BOTTOM = AXIS_HEIGHT
const LABEL_WIDTH = 130
const LABEL_GAP = 42
// 점선을 세운 동안 점 옆에 붙이는 등락률의 줄 간격과, 이 폭보다 가까운 점끼리는 글자가 겹치지 않게 함께 벌린다.
const CURSOR_LABEL_GAP = 21
const CURSOR_LABEL_WIDTH = 195
const TIME_GAP = 46
// 점선 아래의 시각 배지.
const TIME_BADGE_WIDTH = 52
const NAME_MAX = 8
const shortName = (name: string) => (name.length > NAME_MAX ? `${name.slice(0, NAME_MAX - 1)}…` : name)

// 고른 그룹의 큰 하루 흐름. 그룹은 면을 채운 선, 비교하는 종목(또는 하위 그룹)과 지수는 선만 겹쳐 그린다.
export default function FlowCompareChart({ group, others, upColor, downColor, slotCount, slotLabels, slots }: {
  group: Omit<FlowCompareLine, 'color'>
  others: readonly FlowCompareLine[]
  upColor: string
  downColor: string
  slotCount: number
  slotLabels: readonly string[]
  slots: FlowSlotStore
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { width, height } = useElementSize(ref)
  return (
    <div ref={ref} className="h-full w-full overflow-hidden">
      {width > LABEL_WIDTH && height > PLOT_TOP + PLOT_BOTTOM && <Plot {...{ group, others, upColor, downColor, slotCount, slotLabels, slots, width, height }} />}
    </div>
  )
}

function Plot({ group, others, upColor, downColor, slotCount, slotLabels, slots, width, height }: Parameters<typeof FlowCompareChart>[0] & { width: number; height: number }) {
  const id = useId()
  const slot = useSyncExternalStore(slots.subscribe, slots.get)
  const right = width - LABEL_WIDTH
  const bottom = height - PLOT_BOTTOM
  const plot = useMemo(() => {
    const { low, high, ticks } = flowScale([group.series, ...others.map(line => line.series)])
    const xOf = (index: number) => PLOT_LEFT + (index / Math.max(1, slotCount - 1)) * (right - PLOT_LEFT)
    const yOf = (value: number) => PLOT_TOP + ((high - value) / (high - low)) * (bottom - PLOT_TOP)
    const pathOf = (series: FlowSeries) => series.flatMap((value, index) => (value === null ? [] : [`${xOf(index).toFixed(1)} ${yOf(value).toFixed(1)}`])).join('L')
    return { ticks, xOf, yOf, zeroY: yOf(0), groupPath: pathOf(group.series), otherPaths: others.map(line => pathOf(line.series)), times: timeTicks(slotLabels, xOf, TIME_GAP, right) }
  }, [group, others, slotCount, slotLabels, right, bottom])
  const { ticks, xOf, yOf, zeroY, groupPath, otherPaths, times } = plot
  const pointsAt = (at: number | null) => [{ ...group, color: null }, ...others].flatMap(line => {
    const point = lastPointAt(line.series, at ?? Infinity)
    if (!point) return []
    const value = at === null ? line.value : point.value
    return [{ key: line.key, name: line.name, value, x: xOf(point.slot), y: yOf(point.value), color: line.color ?? (value < 0 ? downColor : upColor) }]
  })
  // 오른쪽 끝의 이름과 마지막 등락률은 점선을 세워도 선이 끝나는 높이에 그대로 두고, 그 시각의 이름·등락률은 점 옆에 따로 보인다(2026-12-26 사용자 결정).
  const ends = pointsAt(null)
  const points = slot === null ? ends : pointsAt(slot)
  const labelYs = spreadLabels(ends.map(point => point.y), LABEL_GAP, PLOT_TOP + 10, bottom - 16)
  // 오른쪽 끝 가까이에서는 이름과 겹치지 않게 점선 왼쪽에 둔다. 먼저 끝난 지수는 멀리 있는 자기 점 옆에 따로 둔다.
  const cursorX = slot === null ? 0 : xOf(slot)
  const isLeft = cursorX + CURSOR_LABEL_WIDTH > right
  const isNear = (point: { x: number }) => cursorX - point.x < CURSOR_LABEL_WIDTH * (isLeft ? 2 : 1)
  const cursorYs = new Map([points.filter(isNear), points.filter(point => !isNear(point))].flatMap(side => {
    const ys = spreadLabels(side.map(point => point.y), CURSOR_LABEL_GAP, PLOT_TOP + 6, bottom - 6)
    return side.map((point, index) => [point.key, ys[index]] as const)
  }))
  const first = lastPointAt([...group.series].reverse(), Infinity)
  const firstX = first ? xOf(group.series.length - 1 - first.slot) : PLOT_LEFT
  const last = lastPointAt(group.series, Infinity)
  const lastX = last ? xOf(last.slot) : PLOT_LEFT
  const parts = [
    { key: 'up', color: upColor, y: 0, height: Math.max(0, zeroY) },
    { key: 'down', color: downColor, y: zeroY, height: Math.max(0, height - zeroY) },
  ]
  const time = slot === null ? undefined : slotLabels[slot]
  return (
    <svg width={width} height={height} role="img" aria-label={`${group.name} 하루 흐름 ${toValueLabel(group.value, 1)}%`} className="block text-[13px]" fill="var(--ui-muted)">
      {ticks.map(tick => <path key={tick} d={`M${PLOT_LEFT} ${yOf(tick)}H${right}`} stroke="var(--ui-white)" strokeOpacity={0.1} />)}
      {groupPath && parts.map(part => (
        <g key={part.key}>
          <clipPath id={`${id}-${part.key}`}><rect y={part.y} width={width} height={part.height} /></clipPath>
          <g clipPath={`url(#${id}-${part.key})`}>
            <path d={`M${firstX} ${zeroY}L${groupPath}L${lastX} ${zeroY}Z`} fill={part.color} fillOpacity={0.22} />
            <path d={`M${groupPath}`} fill="none" stroke={part.color} strokeWidth={2.2} strokeLinejoin="round" />
          </g>
        </g>
      ))}
      <path d={`M${PLOT_LEFT} ${zeroY}H${right}`} stroke="var(--ui-muted)" strokeDasharray="2 3" />
      {others.map((line, index) => otherPaths[index] && <path key={line.key} data-flow-compare-line={line.key} d={`M${otherPaths[index]}`} fill="none" stroke={line.color} strokeDasharray={line.isDashed ? '5 3' : undefined} strokeWidth={1.7} strokeLinejoin="round" />)}
      {ticks.map(tick => <text key={tick} data-flow-tick x={PLOT_LEFT - TICK_GAP} y={yOf(tick) + 4} textAnchor="end" fontSize={12} className="tabular-nums">{`${tick > 0 ? '+' : ''}${tick}%`}</text>)}
      {times.map(index => (time === undefined || slot === null || Math.abs(xOf(index) - xOf(slot)) >= TIME_GAP - 2) && <text key={index} x={xOf(index)} y={height - AXIS_CENTER + AXIS_BASELINE} textAnchor="middle" fontSize={AXIS_FONT}>{slotLabels[index]}</text>)}
      {slot !== null && time !== undefined && (
        <>
          <path d={`M${xOf(slot)} ${PLOT_TOP}V${height - AXIS_CENTER - AXIS_BADGE_HEIGHT / 2}`} stroke="var(--ui-control-hover)" strokeDasharray="2 2" />
          <rect data-flow-time-badge x={xOf(slot) - TIME_BADGE_WIDTH / 2} y={height - AXIS_CENTER - AXIS_BADGE_HEIGHT / 2} width={TIME_BADGE_WIDTH} height={AXIS_BADGE_HEIGHT} fill="var(--ui-control)" fillOpacity={0.7} />
          <text x={xOf(slot)} y={height - AXIS_CENTER + AXIS_BASELINE} textAnchor="middle" fontSize={AXIS_FONT} fill="var(--ui-white)" className="tabular-nums">{time}</text>
        </>
      )}
      {ends.map((end, index) => (
        <g key={end.key} fill={end.color} data-flow-compare-name={end.key}>
          <text x={right + 10} y={labelYs[index] - 3} fontSize={LINE_LABEL_FONT} fontWeight={LINE_LABEL_WEIGHT}>{shortName(end.name)}</text>
          <text x={right + 10} y={labelYs[index] + 15} fontSize={LINE_LABEL_FONT} fontWeight={LINE_LABEL_WEIGHT} className="tabular-nums">{toValueLabel(end.value, 1)}%</text>
        </g>
      ))}
      {points.map(point => (
        <g key={point.key} fill={point.color} data-flow-compare-label={point.key}>
          <circle cx={point.x} cy={point.y} r={3.5} />
          {slot !== null && (
            <text x={isNear(point) ? cursorX + (isLeft ? -9 : 9) : point.x + 9} y={(cursorYs.get(point.key) ?? point.y) + 5.5} textAnchor={isNear(point) && isLeft ? 'end' : undefined} fontSize={LINE_LABEL_FONT} fontWeight={LINE_LABEL_WEIGHT} stroke="var(--ui-background)" strokeWidth={5} strokeLinejoin="round" paintOrder="stroke" className="tabular-nums">
              {/* 이름은 일부 선에만 붙이지 않고 모든 선에 붙인다(2026-12-26 사용자 결정). */}
              {`${shortName(point.name)} ${toValueLabel(point.value, 1)}%`}
            </text>
          )}
        </g>
      ))}
      {/* 마우스 자리를 시각으로 바꿀 때 쓰는 그림 영역. */}
      <rect data-flow-plot x={PLOT_LEFT} y={PLOT_TOP} width={Math.max(0, right - PLOT_LEFT)} height={Math.max(0, bottom - PLOT_TOP)} fill="transparent" />
    </svg>
  )
}
