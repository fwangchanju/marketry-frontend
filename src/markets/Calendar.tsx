import CalendarScreen from '@/components/CalendarScreen'
import MobileCalendarScreen from '@/components/MobileCalendarScreen'
import { useIsNarrowScreen } from '@/hooks/useIsNarrowScreen'
import type { CalendarSource } from '@/markets/calendarSource'
import { useKoreaCalendar } from '@/markets/useKoreaCalendar'
import { SNAPSHOT_MARKETS } from '@/markets/snapshotMarkets'
import { useShownMonth } from '@/markets/useShownMonth'
import { useSnapshotCalendar } from '@/markets/useSnapshotCalendar'
import { snapshotMarketInfo, type SnapshotMarket } from '@/utils/markets'

function KoreaCalendar() {
  const [month, selectMonth] = useShownMonth()
  const source: CalendarSource = useKoreaCalendar(month)
  const screen = { market: 'KOREA', label: 'KOREA', month, onSelectMonth: selectMonth, source } as const
  return useIsNarrowScreen() ? <MobileCalendarScreen {...screen} routeMarket="korea" /> : <CalendarScreen {...screen} />
}

function SnapshotCalendar({ market }: { market: SnapshotMarket }) {
  const [month, selectMonth] = useShownMonth()
  const source: CalendarSource = useSnapshotCalendar(market, month)
  const screen = { market, label: snapshotMarketInfo(market).badgeLabel, month, onSelectMonth: selectMonth, source }
  return useIsNarrowScreen() ? <MobileCalendarScreen {...screen} routeMarket={SNAPSHOT_MARKETS[market].routeMarket} /> : <CalendarScreen {...screen} />
}

// 날짜마다 그날의 주도업종(등락률 상위 그룹)을 적는 달력(CALENDAR).
export default function Calendar({ market }: { market: 'KOREA' | SnapshotMarket }) {
  return market === 'KOREA' ? <KoreaCalendar /> : <SnapshotCalendar key={market} market={market} />
}
