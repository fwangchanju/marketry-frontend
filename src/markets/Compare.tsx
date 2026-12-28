import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getMarketTradingSchedule } from '@/api/heatmap'
import CompareScreen, { type CompareColumn } from '@/components/CompareScreen'
import DatePicker from '@/components/DatePicker'
import { INFREQUENT_DATA_CACHE } from '@/hooks/cacheConfig'
import { useSnapshotDays } from '@/hooks/useHeatmap'
import { heatmapKeys } from '@/hooks/queryKeys'
import { useDateSelection } from '@/hooks/useDateSelection'
import { useMarketTradingSchedule } from '@/hooks/useMarketTradingSchedule'
import { useTradingSession } from '@/hooks/useTradingSession'
import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'
import type { MarketIndexBar, MarketId } from '@/markets/marketContract'
import { useCrossMarketPeriod } from '@/hooks/useCrossMarketPeriod'
import { useDayFlow } from '@/markets/useDayFlow'
import { useKoreaIndexBars } from '@/markets/useKoreaIndexBars'
import { useKoreaSettings } from '@/markets/useKoreaSettings'
import { useMarketIndexQuotes, useMarketQuotes, useMarketSnapshotTimes } from '@/markets/useMarketQuotes'
import { useSnapshotMarketSummary, type SnapshotFixedDay } from '@/markets/useSnapshotMarketSummary'
import { useSnapshotSectorExclusion } from '@/markets/useSnapshotSectorExclusion'
import { useSnapshotTierRange } from '@/markets/useSnapshotTierRange'
import type { MapReplay } from '@/hooks/useMapReplay'
import type { HeatmapSectorNode } from '@/types/api'
import { isClosedOn } from '@/utils/compareClosed'
import type { CompareCell } from '@/utils/compareRows'
import { usaCompareDay, type UsaLead } from '@/utils/compareUsaDay'
import { groupFlow } from '@/utils/dayFlow'
import { flowSlotLabels } from '@/utils/flowCursor'
import { MARKET_MAP_SNAPSHOT_PLACEHOLDER_ISO, toSnapshotDateLabel } from '@/utils/format'
import { resolveHeatmapColor } from '@/utils/heatmapColorScale'
import { isMarketValueExcluded, type MarketValueExclusions } from '@/utils/marketValueTier'
import type { SnapshotMarket } from '@/utils/markets'
import { collectItems, computeSectorAverage } from '@/utils/sectorAverage'
import { collectAtDepth } from '@/utils/sectorDepth'
import { previousMonthKey } from '@/utils/snapshotPick'
import { TAIWAN_INDEX_SLOT_COUNT, TAIWAN_INDEX_SLOT_LABELS, isTaiwanClosePending, taipeiToday, taiwanIndexDay } from '@/utils/taiwanIndexDay'

const NO_CELLS: CompareCell[] = []

// 한 국가의 대분류 등락률과 하루 흐름. 제외한 그룹·시가총액 범위·평균 방식은 그 국가의 GRAPH와 같은 값을 쓴다.
function useCompareCells({ id, tree, excludedIds, excludedTiers, useSimpleAverage, replay }: {
  id: MarketId
  tree: HeatmapSectorNode[]
  excludedIds: ReadonlySet<number>
  excludedTiers: MarketValueExclusions
  useSimpleAverage: boolean
  replay: MapReplay | null
}) {
  const { data } = useDayFlow(id, replay?.times ?? null, replay !== null)
  const cells = useMemo(() => collectAtDepth(tree, 1, excludedIds as Set<number>, excludedTiers).flatMap(({ node }): CompareCell[] => {
    const average = computeSectorAverage(node, excludedTiers)
    const value = useSimpleAverage ? average.simpleAvg : average.weightedAvg
    if (value === null) return []
    const series = data ? groupFlow(collectItems(node).filter(item => !isMarketValueExcluded(item, excludedTiers)), data.flow, useSimpleAverage) : undefined
    return [{ name: node.sectorName, value, series }]
  }), [tree, excludedIds, excludedTiers, useSimpleAverage, data])
  return { cells, indexFlows: data?.indexFlows, slotCount: replay?.slotCount ?? 0, slotLabels: flowSlotLabels(replay) }
}

const indexOf = (bar: MarketIndexBar, flows: ReadonlyMap<string, CompareCell['series'] & object> | undefined): CompareColumn['index'] => ({ name: bar.name, value: bar.value, series: flows?.get(bar.key) })

function useSnapshotColumn(market: SnapshotMarket, day: SnapshotFixedDay, useSimpleAverage: boolean) {
  const source = useSnapshotMarketSummary(market, 'MARKETRY', false, true, day)
  const { excludedMarketValueTiers } = useSnapshotTierRange(source.settingPrefix, source.tree)
  const { excludedIds } = useSnapshotSectorExclusion(source.settingPrefix, source.tree, excludedMarketValueTiers)
  const { cells, indexFlows, slotCount, slotLabels } = useCompareCells({ id: market, tree: source.tree, excludedIds, excludedTiers: excludedMarketValueTiers, useSimpleAverage, replay: source.replay })
  const column: CompareColumn = { id: market, time: source.clockTime, index: indexOf(source.indexBars[0], indexFlows), cells, slotCount, slotLabels }
  return { column, liveTime: source.liveSnapshotTime, isLoading: source.isLoading || source.isIndexLoading, isError: source.isError, refetch: source.refetchAll }
}

// 달력에서 고른 날짜에 맞춘 일본·대만의 하루. 그날이 휴장이면 앞선 거래일이 오므로 markClosed로 비운다.
function useAsiaDay(market: 'JAPAN' | 'TAIWAN'): SnapshotFixedDay {
  const times = useMarketSnapshotTimes(market)
  const { selectedTime, isResolving } = useCrossMarketPeriod(market, times.data)
  return { time: selectedTime, isResolving: isResolving && !times.isError }
}

// 가권 지수만 장중 값을 받는다. 달력에서 날짜를 고르면 그날 값만 쓴다.
function useTaiwanIndex(column: CompareColumn, isPast: boolean): { column: CompareColumn; todayTime: string | null } {
  const closeDay = column.time?.slice(0, 10) ?? null
  const closeDayQuotes = useMarketIndexQuotes('TAIWAN', closeDay)
  const todayQuotes = useMarketIndexQuotes('TAIWAN', isPast ? null : taipeiToday())
  const day = taiwanIndexDay({ closeDay, closeRate: column.index.value, closeDayQuotes: closeDayQuotes.data, todayQuotes: isPast ? undefined : todayQuotes.data })
  return {
    column: { ...column, index: { ...column.index, ...day }, slotCount: TAIWAN_INDEX_SLOT_COUNT, slotLabels: TAIWAN_INDEX_SLOT_LABELS.slice(0, day.series?.length ?? 0) },
    todayTime: isPast ? null : todayQuotes.data?.at(-1)?.snapshotTime ?? null,
  }
}

// 값이 없는 칸.
const emptyColumn = ({ id, index }: CompareColumn): CompareColumn => ({ id, time: null, index: { name: index.name, value: null }, cells: NO_CELLS, slotCount: 0, slotLabels: [] })

// 네 국가 비교(COMPARE). 분류는 MARKETRY 하나만 쓴다.
export default function Compare() {
  const { pinned, setSelection } = useDateSelection()
  const [lead, setLead] = useLocalPersistedState<UsaLead>('compare.usaLead', 'previous')

  const settings = useKoreaSettings({ allowReplay: true, compare: true })
  const { avgChangeRateUseSimple, colorScale, data, liveSnapshotTime } = settings
  // 프리마켓과 휴장일에는 한국 칸이 앞선 거래일 종가라, 지수도 그날 값을 쓴다.
  const session = useTradingSession()
  const koreaIndexTime = settings.pinnedSnapshotTime ?? (session === '프리마켓' || session === '장 마감' ? data?.snapshotTime ?? undefined : undefined)
  const koreaIndex = useKoreaIndexBars({ ...settings, pinnedSnapshotTime: koreaIndexTime })
  const koreaCells = useCompareCells({ id: 'KOREA', tree: settings.rootNodes, excludedIds: settings.sectorExclusion.excludedIds, excludedTiers: settings.excludedMarketValueTiers, useSimpleAverage: avgChangeRateUseSimple, replay: settings.replay })
  const korea: CompareColumn = { id: 'KOREA', time: settings.clockTime, index: indexOf(koreaIndex.indexBars[0], koreaCells.indexFlows), cells: koreaCells.cells, slotCount: koreaCells.slotCount, slotLabels: koreaCells.slotLabels }
  const japan = useSnapshotColumn('JAPAN', useAsiaDay('JAPAN'), avgChangeRateUseSimple)
  const taiwan = useSnapshotColumn('TAIWAN', useAsiaDay('TAIWAN'), avgChangeRateUseSimple)

  const { column: taiwanColumn, todayTime: taiwanTodayTime } = useTaiwanIndex(taiwan.column, pinned !== null)
  const taiwanTodayDate = taiwanTodayTime?.slice(0, 10) ?? null

  // 기준 날짜 — 고른 날짜, 없으면 아시아 세 시장의 최신 날짜 중 가장 늦은 날(한국만 쉬는 날에는 일본·대만 날짜).
  // 지난 날짜를 보는 동안 data는 그날 것이라, 달력이 쓰는 최신 날짜(liveDate)는 기억해 둔 최신 시각으로 정한다.
  const liveDates = [pinned ? liveSnapshotTime : data?.snapshotTime ?? liveSnapshotTime, japan.liveTime, taiwan.liveTime].map(time => time?.slice(0, 10) ?? null)
  const isAsiaReady = !settings.isLoading && !japan.isLoading && !taiwan.isLoading
  const liveDate = isAsiaReady ? liveDates.reduce((latest, date) => (date !== null && (latest === null || date > latest) ? date : latest), null) : null
  const asiaDate = pinned?.snapshotTime.slice(0, 10) ?? liveDate

  // 대만은 그날 종가가 들어오기 전까지 그룹을 비우고 가권의 오늘 장중 값만 둔다. 가권도 아직 없으면 칸을 모두 비운다(2026-12-28 사용자 결정).
  const isTaiwanPending = isTaiwanClosePending({ closeDay: taiwan.column.time?.slice(0, 10) ?? null, baseDate: asiaDate, todayDate: taiwanTodayDate })
  const taiwanShown = !isTaiwanPending ? taiwanColumn : taiwanTodayTime ? { ...taiwanColumn, time: taiwanTodayTime, cells: NO_CELLS } : emptyColumn(taiwanColumn)

  const { now } = useMarketTradingSchedule()
  const koreaSchedule = useQuery({
    queryKey: heatmapKeys.tradingSchedule(asiaDate ?? ''),
    queryFn: () => getMarketTradingSchedule(asiaDate ?? ''),
    enabled: asiaDate !== null,
    ...INFREQUENT_DATA_CACHE,
  })
  // 기준 날짜에 쉰 국가는 앞선 거래일 값을 넣지 않고 비우며, 국가 머리의 시각 자리에 기준 날짜와 휴장을 적는다(2026-12-26 사용자 결정).
  const markClosed = (column: CompareColumn, otherDate: string | null = null): CompareColumn => {
    if (asiaDate === null) return column
    const hasQuotes = column.time?.slice(0, 10) === asiaDate || otherDate === asiaDate
    return isClosedOn({ market: column.id, date: asiaDate, hasQuotes, isKoreaHoliday: koreaSchedule.data?.status === 'HOLIDAY', now }) ? { ...emptyColumn(column), closedDate: asiaDate } : column
  }

  // 두 미국 장을 모두 받아 두어 아이콘을 눌러도 기다리지 않는다.
  const usaTimes = useMarketSnapshotTimes('USA')
  const usaLive = useMarketQuotes('USA')
  const isUsaResolving = asiaDate === null || usaTimes.isLoading || usaLive.isLoading
  const usaDayOf = (which: UsaLead) => (isUsaResolving ? null : usaCompareDay(usaTimes.data ?? [], usaLive.data?.snapshotTime ?? null, asiaDate, which))
  const previousDay = usaDayOf('previous')
  const sameDay = usaDayOf('same')
  const usaPrevious = useSnapshotColumn('USA', { time: previousDay?.time ?? null, isResolving: isUsaResolving }, avgChangeRateUseSimple)
  const usaSame = useSnapshotColumn('USA', { time: sameDay?.time ?? null, isResolving: isUsaResolving }, avgChangeRateUseSimple)
  const usa = lead === 'previous' ? usaPrevious : usaSame
  const usaDay = lead === 'previous' ? previousDay : sameDay
  // 이전 미국 장은 앞선 날짜가 맞는 자리라 휴장을 보지 않는다. 같은 날짜의 장이 아직 없으면(개장 전) 비우고, 쉰 날이면 휴장도 적는다.
  const usaColumn = usaDay ? usa.column : lead === 'same' ? markClosed(emptyColumn(usa.column)) : emptyColumn(usa.column)

  // 다른 화면이나 COMPARE 달력에서 고른 날짜는 한국 종가 목록에서 다시 찾는다. 찾는 동안 한국 칸은 최신 값이라 기다리고, 목록을 못 받으면 오류로 보인다.
  const pinnedMonth = pinned?.snapshotTime.slice(0, 7) ?? ''
  const pinnedDays = [
    useSnapshotDays('ALL_STOCK', pinnedMonth, { enabled: pinned !== null, retry: 1 }),
    useSnapshotDays('ALL_STOCK', pinned ? previousMonthKey(pinnedMonth) : '', { enabled: pinned !== null, retry: 1 }),
  ]
  const isKoreaLookupError = pinned !== null && settings.pinnedSnapshotTime === undefined && pinnedDays.some(days => days.isError)
  const others = [japan, taiwan, usa]
  const isError = settings.isError || isKoreaLookupError || others.some(source => source.isError)
  const isKoreaResolving = pinned !== null && settings.pinnedSnapshotTime === undefined
  const isLoading = settings.isLoading || isKoreaResolving || koreaIndex.isLoading || koreaSchedule.isLoading || isUsaResolving || others.some(source => source.isLoading)
  const retry = () => { void Promise.all([settings.refetchHeatmap(), ...(isKoreaLookupError ? pinnedDays.map(days => days.refetch()) : []), ...others.map(source => source.refetch())]) }
  const isPast = pinned !== null
  const asia = [markClosed(korea), markClosed(japan.column), markClosed(taiwanShown, taiwanTodayDate)]
  return (
    <CompareScreen
      columns={lead === 'previous' ? [usaColumn, ...asia] : [...asia, usaColumn]}
      lead={lead}
      onToggleLead={() => setLead(lead === 'previous' ? 'same' : 'previous')}
      state={isError ? { status: 'error', retry } : isLoading ? { status: 'loading' } : { status: 'ready' }}
      colors={settings.colors}
      isPast={isPast}
      onClearDate={() => setSelection(null, null)}
      picker={(
        <DatePicker
          market="COMPARE"
          holidayColor={resolveHeatmapColor(5, colorScale)}
          viewedSnapshotTime={asiaDate && `${asiaDate}T00:00:00`}
          liveSnapshotTime={liveDate && `${liveDate}T00:00:00`}
          onSelectSnapshotTime={snapshotTime => setSelection(snapshotTime === null ? null : { market: 'COMPARE', snapshotTime }, null)}
          isPast={isPast}
        >
          <span className={asiaDate ? undefined : 'invisible'}>{toSnapshotDateLabel(asiaDate ? `${asiaDate}T00:00:00` : MARKET_MAP_SNAPSHOT_PLACEHOLDER_ISO)}</span>
        </DatePicker>
      )}
    />
  )
}
