import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CalendarDirectionButton from '@/components/CalendarDirectionButton'
import { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import { TrophyIcon } from '@/components/icons/AppIcons'
import KindBadge from '@/components/KindBadge'
import { LoadErrorLogo, LoadNote } from '@/components/LoadState'
import MobileMapShell from '@/components/MobileMapShell'
import MonthPicker from '@/components/MonthPicker'
import ScrollArea from '@/components/ScrollArea'
import Spinner from '@/components/Spinner'
import Toolbar from '@/components/Toolbar'
import ToolbarChip from '@/components/ToolbarChip'
import ToolbarModeText from '@/components/ToolbarModeText'
import ToolbarPinButton from '@/components/ToolbarPinButton'
import { useCarriedBoxSize } from '@/hooks/useCarriedBoxSize'
import { useElementSize } from '@/hooks/useElementSize'
import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'
import { CALENDAR_FIRST_MONTH, type CalendarDay, type CalendarSource } from '@/markets/calendarSource'
import type { MarketId } from '@/markets/marketContract'
import { isClosedDate, rateColor, rateText } from '@/utils/calendarDay'
import { WEEKDAY_LABELS } from '@/utils/calendarMonth'
import { groupLevelKind } from '@/utils/groupLevelKind'
import { isLightColor, resolveHeatmapColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { calendarRows, leadingGroups, monthTotals, monthTotalsTitle, type GroupRate, type RateDirection } from '@/utils/leadingGroups'
import { calendarMenu } from '@/utils/marketMenu'
import { MOBILE_MARKET_OPTIONS, type RouteMarket } from '@/utils/mobileMarketRoutes'

// 판은 390px 폭으로 그리고 화면 폭에 맞춰 키운다(GRAPH와 같은 기준 폭).
const CANVAS_WIDTH = 390
// 다른 MOBILE 화면의 로딩원이 화면에 보이는 크기. 공통 값(MOBILE_LOADING_SIZE_CLASS)은 810px 판 기준이라 이 판에서는 화면보다 커진다.
const LOADING_SIZE_CLASS = 'h-[240px] w-[240px]'
// MOBILE의 MARKETRY는 개인이 바꾼 값을 쓰지 않는다(2027-01-02 사용자 결정). 분류 단계도 PC에서 고른 값 대신 대분류다.
const DEPTH = 1
// 툴바를 화면 폭만큼 펼쳐 상승·하락 삼각형을 오른쪽 끝에 둔다(mobileFrameLayout의 툴바 기준 폭).
const TOOLBAR_WIDTH_CLASS = 'w-[438px]'

// 보던 쪽과 보기. 위로 밀어 국가를 바꿔도 그대로이고, 새로고침하면 상승·달력으로 돌아온다.
const lastShown: { direction: RateDirection; isRanking: boolean } = { direction: 'up', isRanking: false }

// 1위 그룹의 바탕(MAP과 같은 색)과 그 위 글자색.
function paintOf(value: number, colorScale: ColorScaleConfig) {
  const backgroundColor = resolveHeatmapColor(value, colorScale)
  return isLightColor(backgroundColor)
    ? { backgroundColor, color: 'var(--ui-surface)' }
    : { backgroundColor, color: 'var(--ui-white)', textShadow: '0 1px 2px rgb(0 0 0 / 0.55)' }
}

// MOBILE CALENDAR — 칸마다 그날 1위 그룹만 적고, 날짜를 누르면 위에 3위까지 적는다. 월간 랭킹은 상단 줄의 트로피 아이콘으로 바꿔 본다(2027-01-02 사용자 결정).
export default function MobileCalendarScreen({ market, routeMarket, label, month, onSelectMonth, source }: {
  market: MarketId
  routeMarket: RouteMarket
  label: string
  // null이면 최근 달이다.
  month: string | null
  onSelectMonth: (month: string | null) => void
  source: CalendarSource
}) {
  const { days, liveDate, state, colors, isComplete } = source
  const { colorScale } = colors
  const navigate = useNavigate()
  const [direction, setDirection] = useState(lastShown.direction)
  const [isRanking, setIsRanking] = useState(lastShown.isRanking)
  const [pickedDate, setPickedDate] = useState<string | null>(null)
  const [boxSize, setBoxSize] = useLocalPersistedState<number>('mobile.boxSizeMarketCapRatio', 100)
  useCarriedBoxSize(setBoxSize)
  const frameRef = useRef<HTMLDivElement>(null)
  const { width, height } = useElementSize(frameRef)
  const scale = width / CANVAS_WIDTH

  const liveMonth = liveDate?.slice(0, 7) ?? null
  const shownMonth = month ?? liveMonth
  const isPast = month !== null && month !== liveMonth
  const selectMonth = (next: string | null) => {
    setPickedDate(null)
    onSelectMonth(next === liveMonth ? null : next)
  }
  const toggleRanking = () => {
    lastShown.isRanking = !isRanking
    setIsRanking(lastShown.isRanking)
  }
  const toggleDirection = () => {
    lastShown.direction = direction === 'up' ? 'down' : 'up'
    setDirection(lastShown.direction)
  }
  // 고르지 않았으면 그 달의 가장 최근 거래일이다.
  const shownDate = pickedDate !== null && days.has(pickedDate) ? pickedDate : [...days.keys()].sort().at(-1) ?? null
  const shownDay = shownDate === null ? undefined : days.get(shownDate)
  const routes = MOBILE_MARKET_OPTIONS.find(option => option.key === routeMarket)!

  const body = state.status === 'loading' ? <div className="flex h-full items-center justify-center"><Spinner delayReveal showElapsed className={LOADING_SIZE_CLASS} /></div>
    : state.status === 'error' ? <div className="flex h-full items-center justify-center"><LoadErrorLogo onRetry={state.retry} /></div>
      : shownMonth === null ? null
        : isRanking ? <Ranking month={shownMonth} days={days} direction={direction} isComplete={isComplete} colorScale={colorScale} />
          : (
            <ScrollArea overlay scrollLabel="달력" className="h-full" contentClassName="flex min-h-full flex-col">
              {/* 보기만 하는 칸이라 위에 두고, 누르는 날짜를 손가락이 닿기 쉬운 아래에 둔다(2027-01-02 사용자 결정). */}
              {shownDate !== null && shownDay && <DayDetail date={shownDate} day={shownDay} direction={direction} colorScale={colorScale} />}
              <div className="grid shrink-0 grid-cols-5 border-0 border-y border-solid border-ui-border bg-ui-background text-center text-[12px] leading-[28px] text-ui-muted">
                {WEEKDAY_LABELS.slice(1, 6).map(weekday => <span key={weekday}>{weekday}</span>)}
              </div>
              {/* 화면이 짧으면 칸 높이를 줄이고, 그래도 모자라면 스크롤한다. */}
              <div className="grid flex-1 auto-rows-[minmax(64px,1fr)] grid-cols-5 gap-px border-0 border-b border-solid border-ui-border bg-ui-border">
                {calendarRows(shownMonth).flatMap((row, week) => row.map((date, weekday) => date === null
                  ? <div key={`${week}-${weekday}`} className="bg-ui-background" />
                  : <DayCell key={date} date={date} first={leadingGroups(days.get(date)?.groups?.[DEPTH - 1] ?? [], direction)[0]} hasQuotes={days.has(date)} isClosed={isClosedDate(market, date, days, liveDate)} isLatest={date === liveDate} isPicked={date === shownDate} onPick={() => setPickedDate(date)} colorScale={colorScale} />))}
              </div>
            </ScrollArea>
          )

  return (
    <MobileMapShell
      pageTitle="CALENDAR"
      topAction={<><CalendarDirectionButton mobile direction={direction} onToggle={toggleDirection} /><RankingButton isOn={isRanking} onToggle={toggleRanking} /></>}
      onSwipe={next => navigate(next === 'next' ? routes.path : routes.graphPath)}
      boxSizeDisabled
      current={routeMarket}
      boxSize={boxSize}
      onChangeBoxSize={setBoxSize}
      fillsHeight
      toolbar={
        <Toolbar>
          <div className={`flex shrink-0 items-center gap-1 whitespace-nowrap ${TOOLBAR_WIDTH_CLASS}`}>
            <ToolbarModeText label={label} showChevron menu={calendarMenu(market)} />
            {shownMonth !== null && liveMonth !== null && (
              <ToolbarChip bare tone={isPast ? 'text-[var(--brand)]' : 'text-ui-white'}>
                <MonthPicker month={shownMonth} firstMonth={CALENDAR_FIRST_MONTH} liveMonth={liveMonth} onSelect={selectMonth} />
              </ToolbarChip>
            )}
            {isPast && <ToolbarChip bare><ToolbarPinButton pinned onUnpin={() => selectMonth(null)} /></ToolbarChip>}
          </div>
        </Toolbar>
      }
      frame={
        // 툴바 배지가 줄 위로 조금 올라오므로 그만큼 비운다.
        <div ref={frameRef} className="absolute inset-x-0 top-0 bottom-2 overflow-hidden">
          {/* 안쪽 스크롤 영역까지 세로 스크롤만 허용해야 좌우 밀기를 브라우저가 가져가지 않는다. */}
          {width > 0 && (
            <div data-mobile-calendar style={{ width: `${CANVAS_WIDTH}px`, height: `${height / scale}px`, transform: `scale(${scale})`, transformOrigin: 'top left' }} className="touch-pan-y bg-ui-background [&_*]:touch-pan-y">{body}</div>
          )}
        </div>
      }
    />
  )
}

// 상단 줄의 월간 랭킹 — 누르면 랭킹, 다시 누르면 달력이다. GRAPH의 선 그래프 아이콘과 같은 자리·크기로 둔다(2027-01-02 사용자 결정).
function RankingButton({ isOn, onToggle }: { isOn: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-label="월간 랭킹" aria-pressed={isOn} onClick={onToggle} className={`flex h-[44px] w-[40px] items-center justify-center border-0 bg-transparent p-0 ${isOn ? 'text-[var(--brand)]' : 'text-ui-text'}`}>
      <TrophyIcon strokeWidth={1.4} className="h-[22px] w-[22px]" aria-hidden="true" />
    </button>
  )
}

function DayCell({ date, first, hasQuotes, isClosed, isLatest, isPicked, onPick, colorScale }: {
  date: string
  // 그날 1위 그룹. 아직 받는 중이면 없다.
  first: GroupRate | undefined
  hasQuotes: boolean
  isClosed: boolean
  // 가장 최근 거래일. PC처럼 청록 테두리를 늘 두고, 고른 날은 흰 테두리로 나눈다(2027-01-02 사용자 결정).
  isLatest: boolean
  isPicked: boolean
  onPick: () => void
  colorScale: ColorScaleConfig
}) {
  const dayNumber = <b className={`pl-0.5 text-[13px] leading-[16px] tabular-nums ${hasQuotes ? 'text-ui-white' : 'text-ui-muted'}`}>{Number(date.slice(8))}</b>
  const cellClass = 'flex min-w-0 flex-col justify-between overflow-hidden bg-ui-background px-1 py-[5px] text-left'
  if (!hasQuotes) return (
    <div data-calendar-day={date} className={cellClass}>
      {dayNumber}
      {isClosed && <span className="m-auto text-[12px] text-ui-muted">휴장</span>}
    </div>
  )
  return (
    <button type="button" data-calendar-day={date} aria-pressed={isPicked} onClick={onPick} className={`relative border-0 ${cellClass} ${isLatest || isPicked ? `after:pointer-events-none after:absolute after:inset-0 after:border-2 after:border-solid after:content-[''] ${isLatest ? 'after:border-brand' : 'after:border-ui-white'}` : ''}`}>
      {dayNumber}
      {first && (
        <span style={paintOf(first.value, colorScale)} className="block w-full px-0.5 py-[3px] text-center text-[12px] leading-[16px] font-semibold">
          <span className="block truncate tracking-[-0.3px]">{first.name}</span>
          <span className="block tabular-nums">{rateText(first.value)}</span>
        </span>
      )}
    </button>
  )
}

// 고른 날의 지수와 3위까지의 그룹.
function DayDetail({ date, day, direction, colorScale }: { date: string; day: CalendarDay; direction: RateDirection; colorScale: ColorScaleConfig }) {
  const weekday = WEEKDAY_LABELS[new Date(`${date}T00:00:00`).getDay()]
  return (
    <section aria-label="고른 날짜의 그룹" data-calendar-detail={date} className="shrink-0 px-3 pt-3 pb-3 text-ui-white">
      <div className="mb-2 flex items-baseline justify-between gap-2 whitespace-nowrap">
        <b className="text-[16px] tabular-nums">{Number(date.slice(5, 7))}월 {Number(date.slice(8))}일 ({weekday})</b>
        <span className="flex gap-2.5 text-[13px] text-ui-muted">
          {day.indexes.map(({ name, value }) => value !== null && <span key={name}>{name} <b className="tabular-nums" style={{ color: rateColor(value, colorScale) }}>{rateText(value)}</b></span>)}
        </span>
      </div>
      {/* 세 줄 높이를 늘 비워 두어 날짜를 바꿔도 달력이 움직이지 않는다. */}
      <div className="flex min-h-[124px] flex-col gap-[5px]">
        {leadingGroups(day.groups?.[DEPTH - 1] ?? [], direction).map(({ name, value }, rank) => (
          <div key={name} style={rank === 0 ? paintOf(value, colorScale) : undefined} className="flex h-[38px] items-center justify-between gap-2 bg-ui-panel px-3 text-[15px] font-semibold">
            <span className="min-w-0 truncate">{name}</span>
            <span className="shrink-0 tabular-nums" style={rank === 0 ? undefined : { color: rateColor(value, colorScale) }}>{rateText(value)}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

const RANKING_ROW_CLASS = 'grid grid-cols-[30px_minmax(0,1fr)_76px_52px] items-center gap-1 border-0 border-b border-solid border-ui-border pr-3 pl-1'

// 월간 랭킹. 값과 순서는 PC 달력 옆 순위와 같다.
function Ranking({ month, days, direction, isComplete, colorScale }: { month: string; days: CalendarSource['days']; direction: RateDirection; isComplete: boolean; colorScale: ColorScaleConfig }) {
  const received = [...days.values()].flatMap(day => day.groups ? [{ rates: day.groups[DEPTH - 1], indexes: day.indexes }] : [])
  const totals = isComplete ? monthTotals(received.map(day => day.rates), direction, received.map(day => day.indexes)) : []
  const groupNames = totals.flatMap(({ name, leadingDays }) => leadingDays === null ? [] : [name])
  return (
    <section aria-label={monthTotalsTitle(month)} className="flex h-full flex-col text-ui-white">
      <div className={`${RANKING_ROW_CLASS} h-10 shrink-0 bg-ui-panel text-[12px] text-ui-muted`}>
        <span className="col-span-2 flex items-center gap-1.5 pl-2 text-[15px] text-ui-white"><KindBadge kind={groupLevelKind(DEPTH)} /><b>{monthTotalsTitle(month)}</b></span>
        {isComplete && <><span className="text-right">{received.length}거래일</span><span className="text-right">3위권</span></>}
      </div>
      {!isComplete || received.length === 0 ? <div className="flex flex-1 items-center justify-center text-ui-muted">{isComplete ? EMPTY_DATA_MESSAGE : <LoadNote state="loading" />}</div> : (
        <ScrollArea overlay scrollLabel="월간 순위" className="min-h-0 flex-1" contentClassName="flex min-h-full flex-col">
          {groupNames.length === 0 && <p className="py-3 text-center text-ui-muted">{direction === 'up' ? '오른' : '내린'} 그룹이 없습니다.</p>}
          {totals.map(({ name, value, leadingDays }) => (
            <div key={name} data-month-total={name} className={`${RANKING_ROW_CLASS} max-h-[44px] min-h-[34px] flex-1 text-[15px] tabular-nums ${leadingDays === null ? 'bg-[color-mix(in_srgb,var(--brand)_12%,transparent)]' : ''}`}>
              <span className="text-center text-ui-muted">{leadingDays === null ? '' : groupNames.indexOf(name) + 1}</span>
              <span className={`truncate font-semibold ${leadingDays === null ? 'text-brand' : ''}`}>{name}</span>
              <b className="text-right" style={{ color: rateColor(value, colorScale) }}>{rateText(value)}</b>
              <span className="text-right text-ui-muted">{leadingDays === null ? '' : `${leadingDays}일`}</span>
            </div>
          ))}
        </ScrollArea>
      )}
    </section>
  )
}
