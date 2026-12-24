import { useMemo } from 'react'
import CompareScreen, { type CompareColumn } from '@/components/CompareScreen'
import DatePicker from '@/components/DatePicker'
import { useDateSelection } from '@/hooks/useDateSelection'
import { useTradingSession } from '@/hooks/useTradingSession'
import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'
import type { MarketIndexBar, MarketId } from '@/markets/marketContract'
import { SNAPSHOT_MARKETS } from '@/markets/snapshotMarkets'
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
import { TAIWAN_INDEX_SLOT_COUNT, TAIWAN_INDEX_SLOT_LABELS, taipeiToday, taiwanIndexDay } from '@/utils/taiwanIndexDay'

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
  const { excludedMarketValueTiers } = useSnapshotTierRange(source.settingPrefix, source.currencyUnit)
  const { excludedIds } = useSnapshotSectorExclusion(source.settingPrefix, source.tree, excludedMarketValueTiers)
  const { cells, indexFlows, slotCount, slotLabels } = useCompareCells({ id: market, tree: source.tree, excludedIds, excludedTiers: excludedMarketValueTiers, useSimpleAverage, replay: source.replay })
  const column: CompareColumn = { id: market, time: source.snapshotTime, index: indexOf(source.indexBars[0], indexFlows), cells, slotCount, slotLabels }
  return { column, liveTime: source.liveSnapshotTime, isLoading: source.isLoading || source.isIndexLoading, isError: source.isError, refetch: source.refetchAll }
}

// 달력에서 고른 날짜에 맞춘 일본·대만의 하루. 그날이 휴장이면 앞선 거래일이다(다른 화면과 같은 규칙).
function useAsiaDay(market: 'JAPAN' | 'TAIWAN'): SnapshotFixedDay {
  const times = useMarketSnapshotTimes(market)
  const { selectedTime, isResolving } = useCrossMarketPeriod(market, times.data)
  return { time: selectedTime, isResolving: isResolving && !times.isError }
}

// 가권 지수만 장중 값을 받는다. 달력에서 날짜를 고르면 그날 값만 쓴다.
function useTaiwanIndex(column: CompareColumn, isPast: boolean): CompareColumn {
  const closeDay = column.time?.slice(0, 10) ?? null
  const closeDayQuotes = useMarketIndexQuotes('TAIWAN', closeDay)
  const todayQuotes = useMarketIndexQuotes('TAIWAN', isPast ? null : taipeiToday())
  const day = taiwanIndexDay({ closeDay, closeRate: column.index.value, closeDayQuotes: closeDayQuotes.data, todayQuotes: isPast ? undefined : todayQuotes.data })
  return { ...column, index: { ...column.index, ...day }, slotCount: TAIWAN_INDEX_SLOT_COUNT, slotLabels: TAIWAN_INDEX_SLOT_LABELS.slice(0, day.series?.length ?? 0) }
}

// 네 국가 비교(COMPARE). 분류는 MARKETRY 하나만 쓴다.
export default function Compare() {
  const { pinned, setSelection } = useDateSelection()
  const [lead, setLead] = useLocalPersistedState<UsaLead>('compare.usaLead', 'previous')

  const settings = useKoreaSettings({ allowReplay: true, compare: true })
  const { avgChangeRateUseSimple, colorScale, data, pinnedSnapshotTime, liveSnapshotTime } = settings
  // 프리마켓과 휴장일에는 한국 칸이 앞선 거래일 종가라, 지수도 그날 값을 쓴다.
  const session = useTradingSession()
  const koreaIndexTime = settings.pinnedSnapshotTime ?? (session === '프리마켓' || session === '장 마감' ? data?.snapshotTime ?? undefined : undefined)
  const koreaIndex = useKoreaIndexBars({ ...settings, pinnedSnapshotTime: koreaIndexTime })
  const koreaCells = useCompareCells({ id: 'KOREA', tree: settings.rootNodes, excludedIds: settings.sectorExclusion.excludedIds, excludedTiers: settings.excludedMarketValueTiers, useSimpleAverage: avgChangeRateUseSimple, replay: settings.replay })
  const korea: CompareColumn = { id: 'KOREA', time: settings.clockTime, index: indexOf(koreaIndex.indexBars[0], koreaCells.indexFlows), cells: koreaCells.cells, slotCount: koreaCells.slotCount, slotLabels: koreaCells.slotLabels }
  const japan = useSnapshotColumn('JAPAN', useAsiaDay('JAPAN'), avgChangeRateUseSimple)
  const taiwan = useSnapshotColumn('TAIWAN', useAsiaDay('TAIWAN'), avgChangeRateUseSimple)

  const taiwanColumn = useTaiwanIndex(taiwan.column, pinned !== null)

  // 기준 날짜 — 고른 날짜, 없으면 아시아 세 시장의 최신 날짜 중 가장 늦은 날(한국만 쉬는 날에는 일본·대만 날짜).
  const liveDates = [data?.snapshotTime ?? liveSnapshotTime, japan.liveTime, taiwan.liveTime].map(time => time?.slice(0, 10) ?? null)
  const isAsiaReady = !settings.isLoading && !japan.isLoading && !taiwan.isLoading
  const asiaDate = pinned?.snapshotTime.slice(0, 10) ?? (isAsiaReady ? liveDates.reduce((latest, date) => (date !== null && (latest === null || date > latest) ? date : latest), null) : null)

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
  // 그 날짜의 미국 장이 아직 없으면(휴장, 개장 전) 칸을 비운다.
  const usaColumn: CompareColumn = usaDay ? usa.column : { id: 'USA', time: null, index: { name: SNAPSHOT_MARKETS.USA.index.name, value: null }, cells: NO_CELLS, slotCount: 0, slotLabels: [] }

  const others = [japan, taiwan, usa]
  const isError = settings.isError || others.some(source => source.isError)
  const isLoading = settings.isLoading || koreaIndex.isLoading || isUsaResolving || others.some(source => source.isLoading)
  const retry = () => { void Promise.all([settings.refetchHeatmap(), ...others.map(source => source.refetch())]) }
  const isPast = pinned !== null
  const asia = [korea, japan.column, taiwanColumn]
  return (
    <CompareScreen
      columns={lead === 'previous' ? [usaColumn, ...asia] : [...asia, usaColumn]}
      lead={lead}
      onToggleLead={() => setLead(lead === 'previous' ? 'same' : 'previous')}
      state={isError ? { status: 'error', retry } : isLoading ? { status: 'loading' } : { status: 'ready' }}
      colors={settings.colors}
      taxonomyUpdatedAt={data?.taxonomyUpdatedAt ?? null}
      isPast={isPast}
      onClearDate={() => setSelection(null, null)}
      picker={(
        <DatePicker
          market="ALL_STOCK"
          holidayColor={resolveHeatmapColor(8, colorScale)}
          viewedSnapshotTime={pinnedSnapshotTime ?? data?.snapshotTime ?? null}
          liveSnapshotTime={liveSnapshotTime}
          onSelectSnapshotTime={settings.onChangePinnedSnapshotTime}
          isPast={isPast}
        >
          <span className={asiaDate ? undefined : 'invisible'}>{toSnapshotDateLabel(asiaDate ? `${asiaDate}T00:00:00` : MARKET_MAP_SNAPSHOT_PLACEHOLDER_ISO)}</span>
        </DatePicker>
      )}
    />
  )
}
