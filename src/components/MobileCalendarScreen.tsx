import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CalendarDirectionButton from '@/components/CalendarDirectionButton'
import { TrophyIcon } from '@/components/icons/AppIcons'
import MobileCalendarBoard from '@/components/MobileCalendarBoard'
import MobileMapShell from '@/components/MobileMapShell'
import MonthPicker from '@/components/MonthPicker'
import Toolbar from '@/components/Toolbar'
import ToolbarChip from '@/components/ToolbarChip'
import ToolbarModeText from '@/components/ToolbarModeText'
import ToolbarPinButton from '@/components/ToolbarPinButton'
import { useCarriedBoxSize } from '@/hooks/useCarriedBoxSize'
import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'
import { CALENDAR_FIRST_MONTH, type CalendarSource } from '@/markets/calendarSource'
import type { MarketId } from '@/markets/marketContract'
import { lastCalendarView } from '@/utils/lastCalendarView'
import { calendarMenu } from '@/utils/marketMenu'
import { MOBILE_MARKET_OPTIONS, type RouteMarket } from '@/utils/mobileMarketRoutes'

// 툴바를 화면 폭만큼 펼쳐 상승·하락 삼각형을 오른쪽 끝에 둔다(mobileFrameLayout의 툴바 기준 폭).
const TOOLBAR_WIDTH_CLASS = 'w-[438px]'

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
  const { liveDate } = source
  const navigate = useNavigate()
  const [direction, setDirection] = useState(lastCalendarView.direction)
  const [isRanking, setIsRanking] = useState(lastCalendarView.isRanking)
  const [pickedDate, setPickedDate] = useState<string | null>(null)
  const [boxSize, setBoxSize] = useLocalPersistedState<number>('mobile.boxSizeMarketCapRatio', 100)
  useCarriedBoxSize(setBoxSize)

  const liveMonth = liveDate?.slice(0, 7) ?? null
  const shownMonth = month ?? liveMonth
  const isPast = month !== null && month !== liveMonth
  const selectMonth = (next: string | null) => {
    setPickedDate(null)
    onSelectMonth(next === liveMonth ? null : next)
  }
  const toggleRanking = () => {
    lastCalendarView.isRanking = !isRanking
    setIsRanking(lastCalendarView.isRanking)
  }
  const toggleDirection = () => {
    lastCalendarView.direction = direction === 'up' ? 'down' : 'up'
    setDirection(lastCalendarView.direction)
  }
  const routes = MOBILE_MARKET_OPTIONS.find(option => option.key === routeMarket)!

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
      frame={<MobileCalendarBoard market={market} month={month} source={source} direction={direction} isRanking={isRanking} pickedDate={pickedDate} onPick={setPickedDate} />}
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
