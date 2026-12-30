import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import TrendScreen, { type TrendPeriod } from '@/components/TrendScreen'
import type { CalendarSource } from '@/markets/calendarSource'
import { useKoreaCalendar } from '@/markets/useKoreaCalendar'
import { useSnapshotCalendar } from '@/markets/useSnapshotCalendar'
import { addMonths, toMonthKey, toShownMonth } from '@/utils/calendarMonth'
import type { RateDirection } from '@/utils/leadingGroups'
import { snapshotMarketInfo, type SnapshotMarket } from '@/utils/markets'

type TrendMarket = 'KOREA' | SnapshotMarket

// 보던 달과 기간. 국가를 바꿔도 그대로이고, 새로고침하면 최근 달로 돌아온다. 최근 달은 null이다.
let lastMonth: string | null = null
let lastPeriod: TrendPeriod = 'month'

// CALENDAR에서 날짜를 누르면 ?date=로 온다. 그 날짜가 있는 달을 열고, 달이나 기간을 바꾸면 주소에서 뺀다.
function useTrendChoice() {
  const [params, setParams] = useSearchParams()
  const param = params.get('date')
  const markedDate = param !== null && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(param) ? param : null
  // 하락 상위를 보다가 왔으면 하락 1·2·3위를 고정한다.
  const markedDirection: RateDirection = params.get('direction') === 'down' ? 'down' : 'up'
  const [month, setMonth] = useState(lastMonth)
  const [period, setPeriod] = useState(lastPeriod)
  const choose = (nextMonth: string | null, nextPeriod: TrendPeriod) => {
    lastMonth = nextMonth
    lastPeriod = nextPeriod
    setMonth(nextMonth)
    setPeriod(nextPeriod)
    if (param !== null) setParams(current => { current.delete('date'); current.delete('direction'); return current }, { replace: true })
  }
  const shownMonth = markedDate?.slice(0, 7) ?? month
  return {
    month: shownMonth,
    period: markedDate ? 'month' as const : period,
    markedDate,
    markedDirection,
    onSelectMonth: (next: string | null) => choose(next, 'month'),
    // 최근 거래일은 늘 지금까지의 거래일이라 보던 달을 최근 달로 돌린다.
    onSelectPeriod: (next: TrendPeriod) => choose(next === 'recent' ? null : shownMonth, next),
  }
}

type TrendChoice = ReturnType<typeof useTrendChoice>

// 최근 거래일 보기는 지난달까지 이어 붙인다. 월간이거나 가장 최근 날짜를 알기 전에는 빈 달을 넘겨 요청하지 않는다.
const previousMonth = ({ period }: TrendChoice, liveDate: string | null) => (period === 'recent' && liveDate !== null ? toMonthKey(addMonths(toShownMonth(liveDate.slice(0, 7)), -1)) : '')

function joinMonths({ period }: TrendChoice, current: CalendarSource, previous: CalendarSource): CalendarSource {
  if (period === 'month') return current
  return {
    ...current,
    days: new Map([...previous.days, ...current.days]),
    state: current.state.status === 'ready' ? previous.state : current.state,
    isComplete: current.isComplete && previous.isComplete,
  }
}

function KoreaTrend({ choice }: { choice: TrendChoice }) {
  const current = useKoreaCalendar(choice.month)
  const previous = useKoreaCalendar(previousMonth(choice, current.liveDate))
  return <TrendScreen market="KOREA" label="KOREA" {...choice} source={joinMonths(choice, current, previous)} />
}

function SnapshotTrend({ market, choice }: { market: SnapshotMarket; choice: TrendChoice }) {
  const current = useSnapshotCalendar(market, choice.month)
  const previous = useSnapshotCalendar(market, previousMonth(choice, current.liveDate))
  return <TrendScreen market={market} label={snapshotMarketInfo(market).badgeLabel} {...choice} source={joinMonths(choice, current, previous)} />
}

// 한 국가의 그룹을 겹친 누적 등락률 그래프(TREND).
export default function Trend({ market }: { market: TrendMarket }) {
  const choice = useTrendChoice()
  return market === 'KOREA' ? <KoreaTrend choice={choice} /> : <SnapshotTrend key={market} market={market} choice={choice} />
}
