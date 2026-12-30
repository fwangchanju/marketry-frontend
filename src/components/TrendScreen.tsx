import { useMemo, useState } from 'react'
import ChangeRateBar from '@/components/ChangeRateBar'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import EmptyMessage, { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import { MainLoadError, MainLoading } from '@/components/LoadState'
import MonthPicker from '@/components/MonthPicker'
import PcPageShell from '@/components/PcPageShell'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import SettingsSegmentedControl from '@/components/SettingsSegmentedControl'
import { SettingsGraphDepthSection } from '@/components/settings/GraphSections'
import { SettingItem } from '@/components/settings/SettingItemParts'
import { SettingsExcludeSection, SettingsMarketValueSection } from '@/components/settings/StockCompositionSections'
import type { SettingsPanelSectionId } from '@/components/settings/settingsSections'
import Toolbar from '@/components/Toolbar'
import ToolbarChip from '@/components/ToolbarChip'
import ToolbarModeText from '@/components/ToolbarModeText'
import ToolbarPinButton from '@/components/ToolbarPinButton'
import TrendChart, { type TrendChartLine } from '@/components/TrendChart'
import { usePageSetting } from '@/hooks/usePageSetting'
import { CALENDAR_FIRST_MONTH, type CalendarSource } from '@/markets/calendarSource'
import type { MarketId } from '@/markets/marketContract'
import { resolveHeatmapExtremeColor } from '@/utils/heatmapColorScale'
import { leadingGroups, type RateDirection } from '@/utils/leadingGroups'
import { calendarMenu } from '@/utils/marketMenu'
import { CALENDAR_DEPTH_KEY } from '@/utils/settingsSchema'
import { trendColors } from '@/utils/trendColors'
import { BOTTOM_COUNT, RECENT_DAY_COUNT, TOP_COUNT, trendLines, type TrendDay, type TrendGroupView } from '@/utils/trendLines'

export type TrendPeriod = 'month' | 'recent'

const SECTION_ORDER: SettingsPanelSectionId[] = ['sheet', 'composition']

// 한국 중분류에서 보던 쪽. 처음은 그 달을 실제로 끈 그룹이 보이는 상위·하위이고(2026-12-30 사용자 결정), 새로고침하면 처음으로 돌아온다.
let lastView: Exclude<TrendGroupView, 'all'> = 'edge'

// 한 국가의 그룹을 한 그래프에 겹친 누적 등락률(2026-12-30 사용자 결정). 시세는 CALENDAR가 받는 하루 종가를 그대로 쓴다.
export default function TrendScreen({ market, label, month, period, markedDate, markedDirection, onSelectMonth, onSelectPeriod, source }: {
  market: MarketId
  label: string
  // null이면 최근 달이다.
  month: string | null
  period: TrendPeriod
  // CALENDAR에서 누른 날짜.
  markedDate: string | null
  markedDirection: RateDirection
  onSelectMonth: (month: string | null) => void
  onSelectPeriod: (period: TrendPeriod) => void
  // 최근 거래일 보기이면 지난달까지 이어 붙인 것이다.
  source: CalendarSource
}) {
  const { days, liveDate, state, colors, filters, isComplete } = source
  const { valueRange, sectorExclusion } = filters
  const { colorScale } = colors
  const [depth, setDepth] = usePageSetting<number>(CALENDAR_DEPTH_KEY, 1)
  const [view, setView] = useState(lastView)
  // 눌러서 고정한 그룹들. 아직 누르지 않았으면(null) CALENDAR에서 온 날의 1·2·3위다.
  const [pickedNames, setPickedNames] = useState<readonly string[] | null>(null)
  const hasMainView = market === 'KOREA' && depth === 2
  const shownView: TrendGroupView = depth === 1 ? 'all' : hasMainView ? view : 'edge'
  const liveMonth = liveDate?.slice(0, 7) ?? null
  const shownMonth = month ?? liveMonth
  const isPast = month !== null && month !== liveMonth

  const markedGroups = markedDate === null ? undefined : days.get(markedDate)?.groups?.[depth - 1]
  const markedNames = useMemo(() => (markedGroups ? leadingGroups(markedGroups, markedDirection).map(group => group.name) : []), [markedGroups, markedDirection])
  // 단계를 바꾸면 그룹이 달라지므로 고정도 처음으로 돌린다.
  const selectDepth = (next: number) => {
    setPickedNames(null)
    setDepth(next)
  }

  const { lines, labels, dates } = useMemo(() => {
    const sorted = !isComplete ? [] : [...days].sort(([a], [b]) => a.localeCompare(b)).flatMap(([date, day]): TrendDay[] => day.groups ? [{ date, groups: day.groups[depth - 1], indexes: day.indexes }] : [])
    const shown = period === 'recent' ? sorted.slice(-RECENT_DAY_COUNT) : sorted
    const trend = trendLines(shown, shownView, markedNames)
    const groupColors = trendColors(trend.groups.map(line => line.path))
    const chartLines: TrendChartLine[] = [
      ...trend.groups.map((line, index) => ({ ...line, color: groupColors[index], isDashed: false })),
      // 지수는 굵은 흰 선이고, 한국의 두 번째 지수(코스닥)는 점선이다.
      ...trend.indexes.map((line, index) => ({ ...line, color: 'var(--ui-white)', isDashed: index > 0 })),
    ]
    return { lines: chartLines, labels: [period === 'recent' ? '시작' : '전월', ...shown.map(day => day.date.slice(5))], dates: shown.map(day => day.date) }
  }, [days, isComplete, depth, period, shownView, markedNames])
  const markedIndex = markedDate === null ? -1 : dates.indexOf(markedDate)
  // 종목 구성이나 보기를 바꿔 고정한 그룹이 사라지면, 모든 선이 흐려지지 않게 고정하지 않은 것으로 본다.
  const pinnedNames = (pickedNames ?? markedNames).filter(name => lines.some(line => line.name === name))
  const rateInk = (value: number) => resolveHeatmapExtremeColor(Number(value.toFixed(1)) || 0, colorScale)
  const selectMonth = (next: string | null) => onSelectMonth(next === liveMonth ? null : next)
  return (
    <PcPageShell
      screenshot={{ captureReady: isComplete }}
      panel={panelState => (
        <SettingsPanel pageLabel="Trend" stockCountLabel={source.stockCountLabel} sheetTabLabel="추세" sheetTabIcon="trend" showPreferenceActions={false} sectionOrder={SECTION_ORDER} taxonomy="MARKETRY" strongIndustryColor={colors.strongIndustryColor} taxonomyAtBottom {...panelState}>
          <SettingsPanelGroup section="sheet">
            <SettingsGraphDepthSection depth={depth} onChange={selectDepth} selectableDepth={3} draftKey={CALENDAR_DEPTH_KEY} description="그래프에 그릴 단계 하나 선택" />
            {hasMainView && (
              <SettingItem title="표시 업종" description={`상위 ${TOP_COUNT}개·하위 ${BOTTOM_COUNT}개 또는 주요 13개`}>
                <SettingsSegmentedControl label="표시 업종" options={[{ value: 'edge' as const, label: '상위·하위' }, { value: 'main' as const, label: '주요 업종' }]} value={view} onChange={next => { lastView = next; setView(next) }} />
              </SettingItem>
            )}
            <SettingItem title="기간" description="월간은 전월 마지막 종가가 기준">
              <SettingsSegmentedControl label="기간" options={[{ value: 'month' as const, label: '월간' }, { value: 'recent' as const, label: `${RECENT_DAY_COUNT}거래일` }]} value={period} onChange={onSelectPeriod} />
            </SettingItem>
          </SettingsPanelGroup>
          <SettingsPanelGroup section="composition">
            <SettingsMarketValueSection isMine={false} tiers={valueRange.tiers} tierRangeMinIndex={valueRange.minIndex} tierRangeMaxIndex={valueRange.maxIndex} onChangeTierRange={valueRange.setRange} slot={valueRange.slot} onChangeSlot={valueRange.setSlot} countLabel={valueRange.countLabel} showDivider={false} currencyUnit={source.currencyUnit} />
            <SettingsExcludeSection sectorFilterEnabled={sectorExclusion.enabled} onToggleSectorFilter={sectorExclusion.toggle} excludedSectors={sectorExclusion.rows} onRemoveExcludedSector={sectorExclusion.remove} suspendedStockCount={sectorExclusion.suspendedStockCount ?? undefined} />
          </SettingsPanelGroup>
        </SettingsPanel>
      )}
    >
      <Toolbar>
        <div className="flex shrink-0 items-center gap-1 whitespace-nowrap">
          <ToolbarModeText page="TREND" label={label} showChevron menu={calendarMenu(market, '/trend')} />
          {shownMonth !== null && liveMonth !== null && (
            <ToolbarChip bare tone={isPast ? 'text-[var(--brand)]' : 'text-ui-white'}>
              <MonthPicker month={shownMonth} firstMonth={CALENDAR_FIRST_MONTH} liveMonth={liveMonth} onSelect={selectMonth} />
            </ToolbarChip>
          )}
          {isPast && <ToolbarChip bare><ToolbarPinButton pinned onUnpin={() => selectMonth(null)} /></ToolbarChip>}
        </div>
      </Toolbar>
      <div className="relative flex min-h-0 flex-1 flex-col">
        {state.status === 'error' ? <MainLoadError onRetry={state.retry} />
          : state.status === 'loading' || !isComplete ? <MainLoading />
            : lines.length === 0 ? <EmptyMessage message={EMPTY_DATA_MESSAGE} />
              : <TrendChart lines={lines} labels={labels} markedSlot={markedIndex < 0 ? null : markedIndex + 1} rateInk={rateInk} pinnedNames={pinnedNames} onPin={setPickedNames} />}
      </div>
      <DisclaimerFooter rightContent={<ChangeRateBar swatches={colors.legendSwatches} />} />
    </PcPageShell>
  )
}
