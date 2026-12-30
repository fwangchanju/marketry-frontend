import { popupRateInk } from '@/utils/popupRateInk'
import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import CalendarDayPopup from '@/components/CalendarDayPopup'
import CalendarDirectionButton from '@/components/CalendarDirectionButton'
import CalendarMonthRanking from '@/components/CalendarMonthRanking'
import CalendarMonthTotals from '@/components/CalendarMonthTotals'
import ChangeRateBar from '@/components/ChangeRateBar'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import { MainLoadError, MainLoading } from '@/components/LoadState'
import MonthPicker from '@/components/MonthPicker'
import PcPageShell from '@/components/PcPageShell'
import ScrollArea from '@/components/ScrollArea'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import { SettingsGraphDepthSection } from '@/components/settings/GraphSections'
import { SettingsExcludeSection, SettingsMarketValueSection } from '@/components/settings/StockCompositionSections'
import type { SettingsPanelSectionId } from '@/components/settings/settingsSections'
import Toolbar from '@/components/Toolbar'
import ToolbarChip from '@/components/ToolbarChip'
import ToolbarModeText from '@/components/ToolbarModeText'
import ToolbarPinButton from '@/components/ToolbarPinButton'
import TrendStocksPopup from '@/components/TrendStocksPopup'
import { usePageSetting } from '@/hooks/usePageSetting'
import { useElementSize } from '@/hooks/useElementSize'
import { CALENDAR_FIRST_MONTH, type CalendarDay, type CalendarSource } from '@/markets/calendarSource'
import type { MarketId } from '@/markets/marketContract'
import { WEEKDAY_LABELS } from '@/utils/calendarMonth'
import { CHART_MARKET_OF, useOpenStockChart } from '@/utils/chartRoute'
import { isLightColor, resolveHeatmapColor, resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { calendarRows, isLeadingRank, leadingGroups, type GroupRate, type MonthTotal, type RateDirection } from '@/utils/leadingGroups'
import { isAnnouncedHoliday } from '@/utils/marketHolidays'
import { calendarMenu } from '@/utils/marketMenu'
import { CALENDAR_DEPTH_KEY } from '@/utils/settingsSchema'
import { stockTotals, type TrendDay } from '@/utils/trendLines'

// 본문이 이보다 좁으면 월간 순위를 달력 옆에 두지 않고 툴바의 트로피로 연다(2026-12-30 사용자 결정).
const SIDE_RANKING_MIN_WIDTH = 1000

// 상승·하락 중 보던 쪽. 국가를 바꿔도 같은 쪽을 보여 주고, 새로고침하면 상승으로 돌아온다.
let lastDirection: RateDirection = 'up'

// 그룹 세 줄과 휴장 글자의 크기.
const GROUP_TEXT_CLASS = 'text-[14px] @max-[185px]:text-[13px] @max-[135px]:text-[12px]'

const SECTION_ORDER: SettingsPanelSectionId[] = ['sheet', 'composition']

// 화면에 0.0%로 적히는 값은 부호와 색도 0으로 본다.
const roundRate = (value: number) => Number(value.toFixed(1)) || 0
const rateText = (value: number) => `${roundRate(value) > 0 ? '+' : ''}${roundRate(value).toFixed(1)}%`

interface GroupPick {
  name: string
  // leading: 상위에 든 날만 진하게(달력에서 누름), all: 모든 날의 등락률과 순위(순위에서 누름).
  view: 'leading' | 'all'
}

// 우클릭으로 연 창. 날짜 칸이면 그날 종목, 월간 랭킹이면 그달 누적이다.
type OpenedStocks = { name: string; row: DOMRect } & ({ date: string; area: DOMRect } | { date: null; value: number })

const rateColor = (value: number, colorScale: ColorScaleConfig) => resolveHeatmapExtremeColor(roundRate(value), colorScale)

// 날짜마다 그날 등락률이 높은 그룹을 적는 월~금 달력. 넓으면 왼쪽에 월간 순위를 늘 두고, 달력에서 그룹을 누르면 그 달에 상위에 든 날만 진하게 남기고, 순위에서 누르면 모든 날에 그 그룹의 등락률과 순위만 적는다(2026-12-30 사용자 결정).
export default function CalendarScreen({ market, label, month, onSelectMonth, source }: {
  market: MarketId
  label: string
  // null이면 최근 달이다.
  month: string | null
  onSelectMonth: (month: string | null) => void
  source: CalendarSource
}) {
  const { days, liveDate, state, colors, filters, isComplete } = source
  const { valueRange, sectorExclusion } = filters
  const { colorScale } = colors
  const [pick, setPick] = useState<GroupPick | null>(null)
  // 같은 곳에서 같은 그룹을 다시 누르면 풀린다. 달력에서 고른 그룹을 순위에서 누르면 모든 날 보기로 바뀐다.
  const togglePick = (name: string, view: GroupPick['view']) => setPick(current => current?.name === name && current.view === view ? null : { name, view })
  const [opened, setOpened] = useState<OpenedStocks | null>(null)
  const openStockChart = useOpenStockChart()
  const [direction, setDirection] = useState(lastDirection)
  const [depth, setDepth] = usePageSetting<number>(CALENDAR_DEPTH_KEY, 1)
  const selectDepth = (next: number) => {
    setDepth(next)
    setPick(null)
  }
  const toggleDirection = () => {
    lastDirection = direction === 'up' ? 'down' : 'up'
    setDirection(lastDirection)
    setPick(null)
  }
  const liveMonth = liveDate?.slice(0, 7) ?? null
  const shownMonth = month ?? liveMonth
  const isPast = month !== null && month !== liveMonth
  const selectMonth = (next: string | null) => {
    setPick(null)
    onSelectMonth(next === liveMonth ? null : next)
  }
  const trendPath = calendarMenu(market, '/trend').find(item => item.active)!.to
  // 그 날짜에 세로선을 세우고 그날 1·2·3위 그룹을 고정한 TREND. 날짜 숫자와 우클릭 창의 아이콘이 같이 쓴다.
  const trendDatePath = (date: string) => `${trendPath}?date=${date}${direction === 'down' ? '&direction=down' : ''}`
  const navigate = useNavigate()
  const bodyRef = useRef<HTMLDivElement>(null)
  const { width, height } = useElementSize(bodyRef, state.status !== 'loading' && state.status !== 'error')
  // 테두리 2px과 요일 줄 29px을 뺀 높이를 주가 나눠 갖는다. 119px은 날짜 칸의 최소 높이(118px)와 선 1px이다.
  const weekHeight = (weeks: number) => Math.max(119, (height - 31) / weeks)
  const hasSideRanking = width >= SIDE_RANKING_MIN_WIDTH
  const rows = shownMonth === null ? [] : calendarRows(shownMonth)
  const monthRates = [...days.values()].flatMap(day => day.groups ? [day.groups[depth - 1]] : [])
  const indexDays = [...days.values()].flatMap(day => day.groups ? [day.indexes] : [])
  const openedName = opened?.name
  const monthStocks = useMemo(() => {
    if (openedName === undefined) return []
    const sorted = [...days].sort(([a], [b]) => a.localeCompare(b)).flatMap(([date, day]): TrendDay[] => day.groups ? [{ date, groups: day.groups[depth - 1], indexes: day.indexes }] : [])
    return stockTotals(sorted, openedName)
  }, [openedName, days, depth])
  const openedGroup = opened && (opened.date === null ? monthRates.flat() : days.get(opened.date)?.groups?.[depth - 1] ?? []).find(group => group.name === opened.name)
  const openChart = (stock: { code: string; name: string }) => openStockChart(CHART_MARKET_OF[market], stock, { sectorPath: [...openedGroup?.path ?? []], marketLabel: label })
  const openDayStocks = (date: string, name: string, row: DOMRect) => {
    if (bodyRef.current) setOpened({ name, row, date, area: bodyRef.current.getBoundingClientRect() })
  }
  // 종목 구성을 바꿔 고른 그룹이 달력에서 모두 빠지면, 달력 전체가 흐려지거나 비지 않게 고르지 않은 것으로 본다.
  const shownPick = pick !== null && monthRates.some(rates => (pick.view === 'all' ? rates : leadingGroups(rates, direction)).some(group => group.name === pick.name)) ? pick : null
  const isClosed = (date: string) => {
    const weekday = new Date(`${date}T00:00:00`).getDay()
    return weekday !== 0 && weekday !== 6 && !days.has(date) && liveDate !== null && (date < liveDate || isAnnouncedHoliday(market, date))
  }
  const totalsProps = shownMonth === null ? null : { month: shownMonth, depth, days: monthRates, indexDays, direction, pickedGroup: shownPick?.name ?? null, onPick: (name: string) => togglePick(name, 'all'), onOpenStocks: ({ name, value }: MonthTotal, row: DOMRect) => setOpened({ name, value, row, date: null }), rateText }
  return (
    <PcPageShell
      screenshot={{ captureReady: isComplete }}
      panel={panelState => (
        <SettingsPanel pageLabel="Calendar" stockCountLabel={source.stockCountLabel} sheetTabLabel="달력" sheetTabIcon="calendar" showPreferenceActions={false} sectionOrder={SECTION_ORDER} taxonomy="MARKETRY" strongIndustryColor={colors.strongIndustryColor} taxonomyAtBottom {...panelState}>
          <SettingsPanelGroup section="sheet">
            <SettingsGraphDepthSection depth={depth} onChange={selectDepth} selectableDepth={3} draftKey={CALENDAR_DEPTH_KEY} description="달력에 적을 단계 하나 선택" />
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
          <ToolbarModeText page="CALENDAR" label={label} showChevron menu={calendarMenu(market)} />
          {shownMonth !== null && liveMonth !== null && (
            <ToolbarChip bare tone={isPast ? 'text-[var(--brand)]' : 'text-ui-white'}>
              <MonthPicker month={shownMonth} firstMonth={CALENDAR_FIRST_MONTH} liveMonth={liveMonth} onSelect={selectMonth} />
            </ToolbarChip>
          )}
          {isPast && <ToolbarChip bare><ToolbarPinButton pinned onUnpin={() => selectMonth(null)} /></ToolbarChip>}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <CalendarDirectionButton direction={direction} onToggle={toggleDirection} />
          {totalsProps && !hasSideRanking && <CalendarMonthTotals {...totalsProps} rateInk={value => roundRate(value) === 0 ? undefined : popupRateInk(value, colorScale)} disabled={!isComplete || monthRates.length === 0} />}
        </div>
      </Toolbar>
      <div className="flex min-h-0 flex-1 flex-col">
        {state.status === 'loading' ? <MainLoading /> : state.status === 'error' ? <MainLoadError onRetry={state.retry} /> : (
          // 테두리와 안쪽 선의 자리·색은 SECTOR·STOCK 표와 같다(2026-12-30 사용자 지시).
          <div ref={bodyRef} className="flex min-h-0 min-w-0 flex-1 gap-1">
            {totalsProps && hasSideRanking && <CalendarMonthRanking {...totalsProps} rateInk={value => rateColor(value, colorScale)} isLoading={!isComplete} weekHeight={weekHeight(rows.length)} />}
            <div data-calendar-frame className="flex min-h-0 min-w-0 flex-1 flex-col border border-ui-border">
              <ScrollArea overlay scrollLabel="달력" className="min-h-0 flex-1" contentClassName="flex min-h-full flex-col">
                {/* 요일 줄은 아래 선까지 30px로, STOCK 머리글(60px)의 절반이다(2026-12-30 사용자 결정). */}
                <div className="grid flex-1 auto-rows-[minmax(118px,1fr)] grid-cols-5 grid-rows-[29px] gap-px bg-ui-border">
                  {WEEKDAY_LABELS.slice(1, 6).map(weekday => <div key={weekday} className="flex items-center justify-center bg-ui-panel text-[13px] font-semibold text-ui-muted">{weekday}</div>)}
                  {rows.flatMap((row, week) => row.map((date, weekday) => (
                    date === null
                      ? <div key={`${week}-${weekday}`} className="bg-ui-background" />
                      : <DayCell key={date} date={date} trendPath={trendDatePath(date)} groups={days.get(date)?.groups?.[depth - 1]} day={days.get(date)} direction={direction} isClosed={isClosed(date)} isLatest={date === liveDate && days.has(date)} pick={shownPick} onPick={togglePick} onOpenStocks={openDayStocks} colorScale={colorScale} />
                  )))}
                </div>
              </ScrollArea>
            </div>
          </div>
        )}
      </div>
      {opened && openedGroup && (opened.date === null
        ? shownMonth !== null && <TrendStocksPopup name={opened.name} level={openedGroup.path?.length ?? depth} value={opened.value} month={shownMonth} stocks={monthStocks} anchor={opened.row} colorScale={colorScale} onOpenStock={openChart} onClose={() => setOpened(null)} />
        : <CalendarDayPopup key={`${opened.date}-${opened.name}`} market={market} date={opened.date} group={openedGroup} anchor={opened.row} area={opened.area} liveTime={opened.date === liveDate ? source.liveTime : null} latestDate={liveDate} useSimpleAverage={source.useSimpleAverage} colorScale={colorScale} currencyUnit={source.currencyUnit} onOpenTrend={() => navigate(trendDatePath(opened.date!))} onOpenStock={item => openChart({ code: item.stockCode, name: item.stockName })} onClose={() => setOpened(null)} />)}
      <DisclaimerFooter rightContent={<ChangeRateBar swatches={colors.legendSwatches} />} />
    </PcPageShell>
  )
}

// 이름이 잘린 줄에만 전체 이름을 툴팁으로 단다. 칸 너비가 창 크기를 따라 바뀌므로 마우스를 올릴 때 잰다.
function hintIfCut(button: HTMLButtonElement, name: string) {
  const label = button.firstElementChild
  if (label && label.scrollWidth > label.clientWidth) button.dataset.hint = name
  else delete button.dataset.hint
}

function DayCell({ date, trendPath, groups, day, direction, isClosed, isLatest, pick, onPick, onOpenStocks, colorScale }: {
  date: string
  trendPath: string
  // 고른 분류 단계의 그룹.
  groups: readonly GroupRate[] | undefined
  day: CalendarDay | undefined
  direction: RateDirection
  isClosed: boolean
  isLatest: boolean
  pick: GroupPick | null
  onPick: (name: string, view: GroupPick['view']) => void
  onOpenStocks: (date: string, name: string, row: DOMRect) => void
  colorScale: ColorScaleConfig
}) {
  return (
    <div data-calendar-day={date} className={`@container flex min-w-0 flex-col overflow-hidden bg-ui-background px-2 pt-[5px] pb-1 ${isLatest ? 'shadow-[inset_0_0_0_1px_var(--brand)]' : ''}`}>
      <div className="flex shrink-0 items-start justify-between gap-1.5 text-[12px] whitespace-nowrap text-ui-muted">
        {/* 날짜를 누르면 TREND에서 그 날짜에 세로선을 세우고 그날 1·2·3위 그룹을 고정해 보여 준다(2026-12-30 사용자 결정). */}
        {day
          ? <Link to={trendPath} aria-label={`${date} TREND에서 보기`} data-calendar-date-link className="-my-0.5 -ml-1 shrink-0 rounded-sm px-1 py-0.5 text-[14px] leading-[18px] font-bold tabular-nums text-ui-white no-underline hover:bg-ui-control focus-visible:bg-ui-control">{Number(date.slice(8))}</Link>
          : <b className="text-[14px] leading-[18px] tabular-nums">{Number(date.slice(8))}</b>}
        {/* 칸이 좁으면 지수를 두 줄로 둔다. */}
        <span className="flex gap-2 leading-[18px] @max-[185px]:flex-col @max-[185px]:items-end @max-[185px]:gap-0 @max-[185px]:leading-[14px]">
          {day?.indexes.map(({ name, value }) => value !== null && (
            <span key={name}>{name} <b className="tabular-nums" style={{ color: rateColor(value, colorScale) }}>{rateText(value)}</b></span>
          ))}
        </span>
      </div>
      {isClosed ? <div className={`m-auto text-ui-muted ${GROUP_TEXT_CLASS}`}>휴장</div> : (
        // 1위만 MAP과 같은 색으로 칠하고 2·3위는 숫자에만 색을 둔다. 세 줄의 두께와 글자 크기는 같다(2026-12-30 사용자 결정).
        <div className="-mx-1 flex min-h-0 flex-1 flex-col justify-center gap-1">
          {pick?.view === 'all' && groups
            ? <PickedGroup name={pick.name} groups={groups} direction={direction} onPick={() => onPick(pick.name, 'all')} onOpenStocks={row => onOpenStocks(date, pick.name, row)} colorScale={colorScale} />
            : groups && leadingGroups(groups, direction).map((group, rank) => <GroupBar key={group.name} {...group} isPainted={rank === 0} isPicked={pick?.name === group.name} isDimmed={pick !== null && pick.name !== group.name} onPick={() => onPick(group.name, 'leading')} onOpenStocks={row => onOpenStocks(date, group.name, row)} colorScale={colorScale} />)}
        </div>
      )}
    </div>
  )
}

// 순위에서 고른 그룹의 그날 등락률과 순위. 순위 밖이거나 반대로 움직인 날도 적는다(2026-12-30 사용자 결정). 순위는 상승이면 많이 오른 순서, 하락이면 많이 내린 순서다.
function PickedGroup({ name, groups, direction, onPick, onOpenStocks, colorScale }: {
  name: string
  groups: readonly GroupRate[]
  direction: RateDirection
  onPick: () => void
  onOpenStocks: (row: DOMRect) => void
  colorScale: ColorScaleConfig
}) {
  const index = groups.findIndex(group => group.name === name)
  if (index < 0) return null
  const rank = direction === 'up' ? index + 1 : groups.length - index
  return (
    <>
      <GroupBar {...groups[index]} isPainted isPicked onPick={onPick} onOpenStocks={onOpenStocks} colorScale={colorScale} />
      <span data-picked-rank={rank} className={`px-2 text-right text-[12px] leading-[18px] tabular-nums ${isLeadingRank(rank) ? 'font-bold text-ui-white' : 'text-ui-muted'}`}>{rank}위</span>
    </>
  )
}

function GroupBar({ name, value, isPainted, isPicked, isDimmed, onPick, onOpenStocks, colorScale }: GroupRate & {
  // MAP과 같은 색으로 바탕을 칠한다. 아니면 숫자에만 색을 둔다.
  isPainted: boolean
  isPicked: boolean
  // 달력에서 다른 그룹을 골라 흐리게 두는 줄.
  isDimmed?: boolean
  onPick: () => void
  // 우클릭하면 그날 이 그룹의 종목 창을 연다.
  onOpenStocks: (row: DOMRect) => void
  colorScale: ColorScaleConfig
}) {
  // 공통 규칙이 포커스된 버튼의 outline과 그림자를 지우므로 누른 표시의 선은 위에 따로 얹는다.
  const backgroundColor = isPainted ? resolveHeatmapColor(value, colorScale) : 'var(--ui-panel)'
  const isLight = isPainted && isLightColor(backgroundColor)
  return (
    <button
      type="button"
      data-calendar-group={name}
      aria-pressed={isPicked}
      onClick={onPick}
      onContextMenu={event => { event.preventDefault(); onOpenStocks(event.currentTarget.getBoundingClientRect()) }}
      onMouseEnter={event => hintIfCut(event.currentTarget, name)}
      onFocus={event => hintIfCut(event.currentTarget, name)}
      style={{ backgroundColor, color: isLight ? 'var(--ui-surface)' : undefined }}
      className={`flex min-h-0 flex-[0_1_24px] cursor-pointer items-center justify-between gap-1.5 border-0 px-2 @max-[135px]:gap-0.5 @max-[135px]:px-1 leading-tight font-bold whitespace-nowrap text-ui-white hover:brightness-125 ${!isPainted || isLight ? '' : '[text-shadow:0_1px_2px_rgb(0_0_0/0.55)]'} ${GROUP_TEXT_CLASS} ${isDimmed ? 'opacity-20' : isDimmed === false && isPicked ? "relative after:pointer-events-none after:absolute after:inset-0 after:border after:border-ui-white after:content-['']" : ''}`}
    >
      <span className="min-w-0 truncate">{name}</span>
      <span className="shrink-0 tabular-nums" style={{ color: isPainted ? undefined : rateColor(value, colorScale) }}>{rateText(value)}</span>
    </button>
  )
}
