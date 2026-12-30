import { useState } from 'react'
import ChangeRateBar from '@/components/ChangeRateBar'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import { MainLoadError, MainLoading } from '@/components/LoadState'
import MonthPicker from '@/components/MonthPicker'
import PcPageShell from '@/components/PcPageShell'
import ScrollArea from '@/components/ScrollArea'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import type { SettingsPanelSectionId } from '@/components/settings/settingsSections'
import Toolbar from '@/components/Toolbar'
import ToolbarChip from '@/components/ToolbarChip'
import ToolbarModeText from '@/components/ToolbarModeText'
import ToolbarPinButton from '@/components/ToolbarPinButton'
import { CALENDAR_FIRST_MONTH, type CalendarDay, type CalendarSource } from '@/markets/calendarSource'
import type { MarketId } from '@/markets/marketContract'
import { WEEKDAY_LABELS } from '@/utils/calendarMonth'
import { resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { LEADING_GROUP_COUNT, weekdayRows } from '@/utils/leadingGroups'
import { calendarMenu } from '@/utils/marketMenu'

const SECTION_ORDER: SettingsPanelSectionId[] = ['sheet']

// 화면에 0.0%로 적히는 값은 부호와 색도 0으로 본다.
const roundRate = (value: number) => Number(value.toFixed(1)) || 0
const rateText = (value: number) => `${roundRate(value) > 0 ? '+' : ''}${roundRate(value).toFixed(1)}%`
const rateColor = (value: number, colorScale: ColorScaleConfig) => resolveHeatmapExtremeColor(roundRate(value), colorScale)

// 날짜마다 그날 등락률이 높은 그룹을 적는 달력. 시세가 있는 월~금만 두고, 그룹을 누르면 그 달에 상위에 든 날만 진하게 남는다(2026-12-30 사용자 결정).
export default function CalendarScreen({ market, label, month, onSelectMonth, source }: {
  market: MarketId
  label: string
  // null이면 최근 달이다.
  month: string | null
  onSelectMonth: (month: string | null) => void
  source: CalendarSource
}) {
  const { days, liveDate, state, colors, isComplete } = source
  const { colorScale } = colors
  const [pickedGroup, setPickedGroup] = useState<string | null>(null)
  const liveMonth = liveDate?.slice(0, 7) ?? null
  const shownMonth = month ?? liveMonth
  const isPast = month !== null && month !== liveMonth
  const selectMonth = (next: string | null) => {
    setPickedGroup(null)
    onSelectMonth(next === liveMonth ? null : next)
  }
  const pickedDays = pickedGroup === null ? 0 : [...days.values()].filter(day => day.groups?.some(group => group.name === pickedGroup)).length
  const rows = shownMonth === null ? [] : weekdayRows(shownMonth)
  return (
    <PcPageShell
      screenshot={{ captureReady: isComplete }}
      panel={panelState => (
        <SettingsPanel pageLabel="Calendar" sheetTabLabel="달력" sheetTabIcon="calendar" showPreferenceActions={false} sectionOrder={SECTION_ORDER} taxonomy="MARKETRY" strongIndustryColor={colors.strongIndustryColor} taxonomyAtBottom {...panelState}>
          <SettingsPanelGroup section="sheet">
            <div className="settings-empty-message"><span className="text-center">읽기 전용</span></div>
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
          {pickedGroup !== null && shownMonth !== null && (
            <span className="ml-2 text-[14px] font-medium text-ui-muted"><b className="text-ui-white">{pickedGroup}</b> {Number(shownMonth.slice(5))}월에 상위 {LEADING_GROUP_COUNT}위 안 {pickedDays}일</span>
          )}
        </div>
      </Toolbar>
      <div className="flex min-h-0 flex-1 flex-col">
        {state.status === 'loading' ? <MainLoading /> : state.status === 'error' ? <MainLoadError onRetry={state.retry} /> : (
          // 테두리 자리와 색은 SECTOR·STOCK 표와 같다(2026-12-30 사용자 지시).
          <div data-calendar-frame className="flex min-h-0 min-w-0 flex-1 flex-col border border-ui-border">
            <ScrollArea overlay scrollLabel="달력" className="min-h-0 flex-1" contentClassName="flex min-h-full flex-col">
              <div className="grid flex-1 auto-rows-[minmax(112px,1fr)] grid-cols-5 grid-rows-[28px] gap-px bg-ui-white/10">
                {WEEKDAY_LABELS.slice(1, 6).map(weekday => <div key={weekday} className="flex items-center justify-center bg-ui-panel text-[13px] font-semibold text-ui-muted">{weekday}</div>)}
                {rows.flatMap((row, week) => row.map((date, weekday) => (
                  date === null
                    ? <div key={`${week}-${weekday}`} className="bg-ui-background" />
                    : <DayCell key={date} date={date} day={days.get(date)} isClosed={liveDate !== null && date < liveDate && !days.has(date)} isLatest={date === liveDate && days.has(date)} pickedGroup={pickedGroup} onPick={setPickedGroup} colorScale={colorScale} />
                )))}
              </div>
            </ScrollArea>
          </div>
        )}
      </div>
      <DisclaimerFooter rightContent={<ChangeRateBar swatches={colors.legendSwatches} />} />
    </PcPageShell>
  )
}

function DayCell({ date, day, isClosed, isLatest, pickedGroup, onPick, colorScale }: {
  date: string
  day: CalendarDay | undefined
  isClosed: boolean
  isLatest: boolean
  pickedGroup: string | null
  onPick: (group: string | null) => void
  colorScale: ColorScaleConfig
}) {
  return (
    <div data-calendar-day={date} className={`@container flex min-w-0 flex-col overflow-hidden bg-ui-background px-2 pt-[5px] pb-1 ${isLatest ? 'shadow-[inset_0_0_0_1px_var(--brand)]' : ''}`}>
      <div className="flex shrink-0 items-start justify-between gap-1.5 text-[12px] whitespace-nowrap text-ui-muted">
        <b className={`text-[14px] leading-[18px] tabular-nums ${day ? 'text-ui-white' : ''}`}>{Number(date.slice(8))}</b>
        {/* 칸이 좁으면 지수를 두 줄로 둔다. */}
        <span className="flex gap-2 leading-[18px] @max-[185px]:flex-col @max-[185px]:items-end @max-[185px]:gap-0 @max-[185px]:leading-[14px]">
          {day?.indexes.map(({ name, value }) => value !== null && (
            <span key={name}>{name} <b className="tabular-nums" style={{ color: rateColor(value, colorScale) }}>{rateText(value)}</b></span>
          ))}
        </span>
      </div>
      {isClosed ? <div className="m-auto text-[13px] text-ui-muted">휴장</div> : (
        <div className="flex min-h-0 flex-1 flex-col justify-evenly">
          {day?.groups?.map(({ name, value }) => {
            const isPicked = pickedGroup === name
            return (
              <button
                key={name}
                type="button"
                data-calendar-group={name}
                aria-pressed={isPicked}
                onClick={() => onPick(isPicked ? null : name)}
                className={`-mx-[5px] flex min-h-0 flex-[0_1_28px] cursor-pointer items-center justify-between gap-1.5 border-0 px-[5px] text-[15px] leading-tight font-bold whitespace-nowrap text-ui-white focus-visible:outline focus-visible:outline-ui-white @max-[185px]:text-[14px] ${isPicked ? 'bg-brand-surface' : `bg-transparent hover:bg-ui-white/10 ${pickedGroup === null ? '' : 'opacity-20'}`}`}
              >
                <span className="min-w-0 truncate">{name}</span>
                <span className="shrink-0 text-[14px] tabular-nums" style={isPicked ? undefined : { color: rateColor(value, colorScale) }}>{rateText(value)}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
