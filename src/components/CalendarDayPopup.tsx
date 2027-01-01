import { useMemo } from 'react'
import GroupFlowPopup, { type GroupFlowTarget } from '@/components/GroupFlowPopup'
import { useKoreaDaySchedule } from '@/hooks/useKoreaDaySchedule'
import type { MarketId } from '@/markets/marketContract'
import { useDayFlow } from '@/markets/useDayFlow'
import { useMarketSnapshotTimes } from '@/markets/useMarketQuotes'
import type { HeatmapItem } from '@/types/api'
import { mayHaveDayFlow } from '@/utils/calendarDayFlow'
import type { CurrencyUnit } from '@/utils/currencyUnit'
import { groupFlow } from '@/utils/dayFlow'
import { graphFlowRange, type FlowRange } from '@/utils/flowRange'
import { dateWithWeekday, toPctSigned } from '@/utils/format'
import type { ColorScaleConfig } from '@/utils/heatmapColorScale'
import { koreaRegularHours } from '@/utils/koreaLateOpen'
import type { GroupRate } from '@/utils/leadingGroups'
import type { SnapshotMarket } from '@/utils/markets'
import { averageModeLabel } from '@/utils/sectorAverage'
import { koreaReplayTimes, regularSessionTimes, snapshotReplaySlotCount, snapshotReplayTimes } from '@/utils/replayTimes'

const GAP = 2
const rateOf = (item: HeatmapItem) => item.changeRate
const rateText = (value: number) => toPctSigned(value, 1)

interface Props {
  market: MarketId
  date: string
  // 우클릭한 날의 그룹.
  group: GroupRate
  // 우클릭한 줄의 자리와, 창이 넘지 않을 달력 영역.
  anchor: DOMRect
  area: DOMRect
  // 종가 대신 지금 시세로 채운 날이면 그 시각.
  liveTime: string | null
  latestDate: string | null
  useSimpleAverage: boolean
  colorScale: ColorScaleConfig
  currencyUnit: CurrencyUnit
  onOpenTrend: () => void
  onOpenStock: (item: HeatmapItem) => void
  onClose: () => void
}

// CALENDAR 날짜 칸의 그룹을 우클릭하면 뜨는 창 — 그날 종목별 등락률이다. 5분 시세가 남아 있는 최근 거래일에는 MAP의 우클릭 창처럼 하루 선도 보인다(2026-12-30 사용자 결정).
export default function CalendarDayPopup(props: Props) {
  if (!mayHaveDayFlow(props.date, props.latestDate)) return <DayPopup {...props} range={null} isRangeLoading={false} />
  return props.market === 'KOREA' ? <KoreaDayPopup {...props} /> : <SnapshotDayPopup {...props} market={props.market} />
}

function KoreaDayPopup(props: Props) {
  const { date, liveTime } = props
  const schedule = useKoreaDaySchedule(date)
  const { open, close } = koreaRegularHours(schedule.data)
  const range = useMemo(() => {
    const times = koreaReplayTimes(date, liveTime, open, close)
    return graphFlowRange({ times, slotCount: regularSessionTimes(date, null, open, close).length, lastShownTime: times.at(-1) ?? '' }, null, 'KOREA')
  }, [date, liveTime, open, close])
  return <DayPopup {...props} range={schedule.isLoading ? null : range} isRangeLoading={schedule.isLoading} />
}

function SnapshotDayPopup({ market, ...props }: Props & { market: SnapshotMarket }) {
  const { date, liveTime } = props
  const saved = useMarketSnapshotTimes(market)
  const range = useMemo(() => {
    const times = snapshotReplayTimes(market, saved.data ?? [], date)
    return times.length < 2 ? null : graphFlowRange({ times, slotCount: snapshotReplaySlotCount(market, times), lastShownTime: times[times.length - 1] }, liveTime, market)
  }, [market, saved.data, date, liveTime])
  return <DayPopup {...props} market={market} range={range} isRangeLoading={saved.isLoading} />
}

function DayPopup({ market, date, group, anchor, area, useSimpleAverage, colorScale, currencyUnit, onOpenTrend, onOpenStock, onClose, range, isRangeLoading }: Props & {
  // null이면 하루 선이 없는 날이다.
  range: FlowRange | null
  isRangeLoading: boolean
}) {
  const dayFlow = useDayFlow(market, range?.times ?? null, range !== null)
  const flow = dayFlow.data?.flow ?? null
  const items = useMemo(() => group.stocks?.('ranged') ?? [], [group])
  const series = useMemo(() => (flow ? groupFlow(items, flow, useSimpleAverage) : undefined), [flow, items, useSimpleAverage])
  const hasNoFlow = range === null || (series !== undefined && series.filter(value => value !== null).length < 2)
  const target = useMemo<GroupFlowTarget>(() => {
    return {
      name: group.name,
      level: group.path?.length ?? 1,
      value: group.value,
      items,
      // 줄 오른쪽에 붙이고, 자리가 없으면 왼쪽에 붙인다.
      point: { x: anchor.right + GAP, y: anchor.top },
      leftEnd: anchor.left - GAP,
      bounds: { right: area.right, bottom: area.bottom },
    }
  }, [group, items, anchor, area])
  return (
    <GroupFlowPopup
      target={target}
      series={series}
      flow={flow}
      flowState={isRangeLoading ? 'loading' : hasNoFlow ? 'none' : flow ? 'ready' : dayFlow.isError ? 'error' : 'loading'}
      onRetry={() => void dayFlow.refetch()}
      startLabel={range?.labels[0] ?? ''}
      endLabel={range?.endLabel ?? ''}
      slotCount={range?.slotCount ?? 0}
      valueText={rateText}
      valueOf={rateOf}
      colorScale={colorScale}
      date={dateWithWeekday(date)}
      rateNote={averageModeLabel(useSimpleAverage)}
      currencyUnit={currencyUnit}
      onOpenTrend={onOpenTrend}
      onOpenStock={onOpenStock}
      onClose={onClose}
      closesOnOutside
    />
  )
}
