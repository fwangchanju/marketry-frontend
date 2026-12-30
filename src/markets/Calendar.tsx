import CalendarScreen from '@/components/CalendarScreen'
import type { CalendarSource } from '@/markets/calendarSource'
import { useKoreaCalendar } from '@/markets/useKoreaCalendar'
import { useShownMonth } from '@/markets/useShownMonth'
import { useSnapshotCalendar } from '@/markets/useSnapshotCalendar'
import { snapshotMarketInfo, type SnapshotMarket } from '@/utils/markets'

function KoreaCalendar() {
  const [month, selectMonth] = useShownMonth()
  const source: CalendarSource = useKoreaCalendar(month)
  return <CalendarScreen market="KOREA" label="KOREA" month={month} onSelectMonth={selectMonth} source={source} />
}

function SnapshotCalendar({ market }: { market: SnapshotMarket }) {
  const [month, selectMonth] = useShownMonth()
  const source: CalendarSource = useSnapshotCalendar(market, month)
  return <CalendarScreen market={market} label={snapshotMarketInfo(market).badgeLabel} month={month} onSelectMonth={selectMonth} source={source} />
}

// 날짜마다 그날의 주도업종(등락률 상위 그룹)을 적는 달력(CALENDAR).
export default function Calendar({ market }: { market: 'KOREA' | SnapshotMarket }) {
  return market === 'KOREA' ? <KoreaCalendar /> : <SnapshotCalendar key={market} market={market} />
}
