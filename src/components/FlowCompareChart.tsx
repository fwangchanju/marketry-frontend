import { useId, useMemo, useRef, useSyncExternalStore } from 'react'
import { useElementSize } from '@/hooks/useElementSize'
import type { FlowSeries } from '@/utils/dayFlow'
import { flowScale, lastPointAt, spreadLabels, timeTicks, type FlowSlotStore } from '@/utils/flowCompare'
import { toPctSigned } from '@/utils/format'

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

// 첫 시각(09:00)도 선이 시작하는 자리에 가운데로 맞추도록 글자 반만큼 비운다. 그래야 시각 사이 간격이 고르게 보인다.
const PLOT_LEFT = 20
const PLOT_TOP = 12
const PLOT_BOTTOM = 24
const LABEL_WIDTH = 104
const LABEL_GAP = 36
const TIME_GAP = 52
const NAME_MAX = 8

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
  const points = [{ ...group, color: null }, ...others].flatMap(line => {
    const point = lastPointAt(line.series, slot ?? Infinity)
    if (!point) return []
    const value = slot === null ? line.value : point.value
    return [{ key: line.key, name: line.name, value, x: xOf(point.slot), y: yOf(point.value), color: line.color ?? (value < 0 ? downColor : upColor) }]
  })
  const labelYs = spreadLabels(points.map(point => point.y), LABEL_GAP, PLOT_TOP + 6, bottom - 12)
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
    <svg width={width} height={height} role="img" aria-label={`${group.name} 하루 흐름 ${toPctSigned(group.value, 1)}`} className="block text-[13px]" fill="var(--ui-muted)">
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
      {ticks.map(tick => <text key={tick} x={PLOT_LEFT + 2} y={yOf(tick) - 4} fontSize={12} stroke="var(--ui-background)" strokeWidth={4} paintOrder="stroke">{`${tick > 0 ? '+' : ''}${tick}%`}</text>)}
      {times.map(index => (time === undefined || slot === null || Math.abs(xOf(index) - xOf(slot)) >= TIME_GAP - 10) && <text key={index} x={xOf(index)} y={height - 5} textAnchor="middle">{slotLabels[index]}</text>)}
      {slot !== null && time !== undefined && (
        <>
          <path d={`M${xOf(slot)} ${PLOT_TOP}V${bottom}`} stroke="var(--ui-control-hover)" strokeDasharray="2 2" />
          <text x={xOf(slot)} y={height - 5} textAnchor="middle" fill="var(--ui-white)">{time}</text>
        </>
      )}
      {points.map((point, index) => (
        <g key={point.key} fill={point.color} data-flow-compare-label={point.key}>
          <circle cx={point.x} cy={point.y} r={3.5} />
          <text x={right + 10} y={labelYs[index] - 3}>{point.name.length > NAME_MAX ? `${point.name.slice(0, NAME_MAX - 1)}…` : point.name}</text>
          <text x={right + 10} y={labelYs[index] + 13} fontSize={15} fontWeight={700} className="tabular-nums">{toPctSigned(point.value, 1)}</text>
        </g>
      ))}
      {/* 마우스 자리를 시각으로 바꿀 때 쓰는 그림 영역. */}
      <rect data-flow-plot x={PLOT_LEFT} y={PLOT_TOP} width={Math.max(0, right - PLOT_LEFT)} height={Math.max(0, bottom - PLOT_TOP)} fill="transparent" />
    </svg>
  )
}
