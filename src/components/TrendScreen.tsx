import { useMemo, useState } from 'react'
import ChangeRateBar from '@/components/ChangeRateBar'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import EmptyMessage, { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import { MainLoadError, MainLoading } from '@/components/LoadState'
import MonthPicker from '@/components/MonthPicker'
import PcPageShell from '@/components/PcPageShell'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import { SettingsGraphDepthSection } from '@/components/settings/GraphSections'
import { SettingsExcludeSection, SettingsMarketValueSection } from '@/components/settings/StockCompositionSections'
import type { SettingsPanelSectionId } from '@/components/settings/settingsSections'
import Toolbar from '@/components/Toolbar'
import ToolbarChip from '@/components/ToolbarChip'
import ToolbarModeText from '@/components/ToolbarModeText'
import ToolbarPinButton from '@/components/ToolbarPinButton'
import TrendChart, { type TrendChartLine } from '@/components/TrendChart'
import TrendStocksPopup from '@/components/TrendStocksPopup'
import { usePageSetting } from '@/hooks/usePageSetting'
import { CALENDAR_FIRST_MONTH, type CalendarSource } from '@/markets/calendarSource'
import type { MarketId } from '@/markets/marketContract'
import { CHART_MARKET_OF, useOpenStockChart } from '@/utils/chartRoute'
import { resolveHeatmapExtremeColor } from '@/utils/heatmapColorScale'
import { leadingGroups, type RateDirection } from '@/utils/leadingGroups'
import { calendarMenu } from '@/utils/marketMenu'
import { CALENDAR_DEPTH_KEY } from '@/utils/settingsSchema'
import { trendColors } from '@/utils/trendColors'
import { stockTotals, trendLines, type TrendDay, type TrendGroupView } from '@/utils/trendLines'
import { stockCountHintOf } from '@/utils/stockCountLabel'

const SECTION_ORDER: SettingsPanelSectionId[] = ['sheet', 'composition']

// 한 국가의 그룹을 한 그래프에 겹친 누적 등락률(2026-12-30 사용자 결정). 시세는 CALENDAR가 받는 하루 종가를 그대로 쓴다.
export default function TrendScreen({ market, label, month, markedDate, markedDirection, onSelectMonth, source }: {
  market: MarketId
  label: string
  // null이면 최근 달이다.
  month: string | null
  // CALENDAR에서 누른 날짜.
  markedDate: string | null
  markedDirection: RateDirection
  onSelectMonth: (month: string | null) => void
  source: CalendarSource
}) {
  const { days, liveDate, state, colors, filters, isComplete } = source
  const { valueRange, sectorExclusion } = filters
  const { colorScale } = colors
  const [depth, setDepth] = usePageSetting<number>(CALENDAR_DEPTH_KEY, 1)
  // 눌러서 고정한 그룹들. 아직 누르지 않았으면(null) CALENDAR에서 온 날의 1·2·3위다.
  const [pickedNames, setPickedNames] = useState<readonly string[] | null>(null)
  // 우클릭한 그룹의 종목 창.
  const [opened, setOpened] = useState<{ name: string; anchor: { left: number; top: number } } | null>(null)
  const openStockChart = useOpenStockChart()
  const shownView: TrendGroupView = depth === 1 ? 'all' : 'edge'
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

  const { lines, dates, trendDays } = useMemo(() => {
    const sorted = !isComplete ? [] : [...days].sort(([a], [b]) => a.localeCompare(b)).flatMap(([date, day]): TrendDay[] => day.groups ? [{ date, groups: day.groups[depth - 1], indexes: day.indexes }] : [])
    const trend = trendLines(sorted, shownView, markedNames)
    const groupColors = trendColors(trend.groups.map(line => line.path))
    const chartLines: TrendChartLine[] = [
      ...trend.groups.map((line, index) => ({ ...line, color: groupColors[index], isDashed: false })),
      // 지수는 굵은 흰 선이고, 한국의 두 번째 지수(코스닥)는 점선이다.
      ...trend.indexes.map((line, index) => ({ ...line, color: 'var(--ui-white)', isDashed: index > 0 })),
    ]
    return { lines: chartLines, dates: sorted.map(day => day.date), trendDays: sorted }
  }, [days, isComplete, depth, shownView, markedNames])
  const openedLine = opened && lines.find(line => line.name === opened.name)
  const openedStocks = useMemo(() => (opened ? stockTotals(trendDays, opened.name) : []), [opened, trendDays])
  const markedIndex = markedDate === null ? -1 : dates.indexOf(markedDate)
  // 종목 구성이나 달을 바꿔 고정한 그룹이 사라지면, 모든 선이 흐려지지 않게 고정하지 않은 것으로 본다.
  const pinnedNames = (pickedNames ?? markedNames).filter(name => lines.some(line => line.name === name))
  const rateInk = (value: number) => resolveHeatmapExtremeColor(Number(value.toFixed(1)) || 0, colorScale)
  const selectMonth = (next: string | null) => onSelectMonth(next === liveMonth ? null : next)
  return (
    <PcPageShell
      screenshot={{ captureReady: isComplete }}
      panel={panelState => (
        <SettingsPanel pageLabel="Trend" stockCountLabel={source.stockCountLabel} stockCountHint={stockCountHintOf(market)} sheetTabLabel="추세" sheetTabIcon="trend" showPreferenceActions={false} sectionOrder={SECTION_ORDER} taxonomy="MARKETRY" strongIndustryColor={colors.strongIndustryColor} taxonomyAtBottom {...panelState}>
          <SettingsPanelGroup section="sheet">
            <SettingsGraphDepthSection depth={depth} onChange={selectDepth} selectableDepth={3} draftKey={CALENDAR_DEPTH_KEY} description="그래프에 그릴 단계 하나 선택" />
          </SettingsPanelGroup>
          <SettingsPanelGroup section="composition">
            <SettingsMarketValueSection tiers={valueRange.tiers} tierRangeMinIndex={valueRange.minIndex} tierRangeMaxIndex={valueRange.maxIndex} onChangeTierRange={valueRange.setRange} slot={valueRange.slot} onChangeSlot={valueRange.setSlot} countLabel={valueRange.countLabel} showDivider={false} currencyUnit={source.currencyUnit} />
            <SettingsExcludeSection sectorFilterEnabled={sectorExclusion.enabled} onToggleSectorFilter={sectorExclusion.toggle} excludedSectors={sectorExclusion.rows} onRemoveExcludedSector={sectorExclusion.remove} suspendedStockCount={sectorExclusion.suspendedStockCount ?? undefined} />
          </SettingsPanelGroup>
        </SettingsPanel>
      )}
    >
      <Toolbar>
        <div className="flex shrink-0 items-center gap-1 whitespace-nowrap">
          <ToolbarModeText label={label} showChevron menu={calendarMenu(market, '/trend')} />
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
              : <TrendChart key={`${market}-${depth}-${shownMonth}`} lines={lines} dates={dates} markedSlot={markedIndex < 0 ? null : markedIndex + 1} rateInk={rateInk} pinnedNames={pinnedNames} onPin={setPickedNames} onOpenStocks={(name, anchor) => setOpened({ name, anchor })} />}
      </div>
      {opened && openedLine && shownMonth !== null && <TrendStocksPopup name={opened.name} level={openedLine.path.length} value={openedLine.values[openedLine.values.length - 1]} month={shownMonth} stocks={openedStocks} anchor={opened.anchor} colorScale={colorScale} onOpenStock={stock => openStockChart(CHART_MARKET_OF[market], stock, { sectorPath: [...openedLine.path], marketLabel: label, isMarketryPath: true })} onClose={() => setOpened(null)} />}
      <DisclaimerFooter rightContent={<ChangeRateBar swatches={colors.legendSwatches} />} />
    </PcPageShell>
  )
}
