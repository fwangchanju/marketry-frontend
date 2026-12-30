import { useSearchParams } from 'react-router-dom'
import TrendScreen from '@/components/TrendScreen'
import { useKoreaCalendar } from '@/markets/useKoreaCalendar'
import { useShownMonth } from '@/markets/useShownMonth'
import { useSnapshotCalendar } from '@/markets/useSnapshotCalendar'
import type { RateDirection } from '@/utils/leadingGroups'
import { snapshotMarketInfo, type SnapshotMarket } from '@/utils/markets'

type TrendMarket = 'KOREA' | SnapshotMarket

// CALENDAR에서 날짜를 누르면 ?date=로 온다. 그 날짜가 있는 달을 열고, 달을 바꾸면 주소에서 뺀다.
function useTrendChoice() {
  const [params, setParams] = useSearchParams()
  const param = params.get('date')
  const markedDate = param !== null && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(param) ? param : null
  // 하락 상위를 보다가 왔으면 하락 1·2·3위를 고정한다.
  const markedDirection: RateDirection = params.get('direction') === 'down' ? 'down' : 'up'
  const [month, selectMonth] = useShownMonth()
  const onSelectMonth = (next: string | null) => {
    selectMonth(next)
    if (param !== null) setParams(current => { current.delete('date'); current.delete('direction'); return current }, { replace: true })
  }
  return { month: markedDate?.slice(0, 7) ?? month, markedDate, markedDirection, onSelectMonth }
}

type TrendChoice = ReturnType<typeof useTrendChoice>

function KoreaTrend({ choice }: { choice: TrendChoice }) {
  return <TrendScreen market="KOREA" label="KOREA" {...choice} source={useKoreaCalendar(choice.month)} />
}

function SnapshotTrend({ market, choice }: { market: SnapshotMarket; choice: TrendChoice }) {
  return <TrendScreen market={market} label={snapshotMarketInfo(market).badgeLabel} {...choice} source={useSnapshotCalendar(market, choice.month)} />
}

// 한 국가의 그룹을 겹친 누적 등락률 그래프(TREND).
export default function Trend({ market }: { market: TrendMarket }) {
  const choice = useTrendChoice()
  return market === 'KOREA' ? <KoreaTrend choice={choice} /> : <SnapshotTrend key={market} market={market} choice={choice} />
}
