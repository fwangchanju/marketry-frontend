import MobileCalendarBoard from '@/components/MobileCalendarBoard'
import { MobileGraphPreview, MobileMapPreview } from '@/components/MobileSwipePreview'
import type { MobileMarketData } from '@/components/MobileScreen'
import type { CalendarSource } from '@/markets/calendarSource'
import type { MarketId } from '@/markets/marketContract'
import { useKoreaCalendar } from '@/markets/useKoreaCalendar'
import { useKoreaMobileData } from '@/markets/useKoreaMobileData'
import { useShownMonth } from '@/markets/useShownMonth'
import { useSnapshotCalendar } from '@/markets/useSnapshotCalendar'
import { useSnapshotMobileData } from '@/markets/useSnapshotMobileData'
import { normalizeMobileBoxSizeRatio } from '@/utils/groupLayoutWeights'
import { lastCalendarView } from '@/utils/lastCalendarView'
import type { MobilePage, RouteMarket } from '@/utils/mobileMarketRoutes'
import { snapshotMarketBySegment, type SnapshotMarket } from '@/utils/markets'

// CALENDAR로 들어가거나 나올 때 따라오는 미리보기(2027-01-02 사용자 결정). 붙어 있는 동안 자료를 받아 두고, 미는 동안에만 page를 그린다.
// 자료를 받는 중이면 MAP과 GRAPH 사이의 미리보기처럼 로딩원이 따라온다.
export default function MobileSidePreviews({ from, market, page, boxSize }: { from: MobilePage; market: RouteMarket; page: MobilePage | null; boxSize: number }) {
  const snapshotMarket = snapshotMarketBySegment(market)?.id ?? null
  if (from === 'CALENDAR') return snapshotMarket === null ? <KoreaBoards page={page} boxSize={boxSize} /> : <SnapshotBoards market={snapshotMarket} page={page} boxSize={boxSize} />
  return snapshotMarket === null ? <KoreaCalendarPreview page={page} /> : <SnapshotCalendarPreview market={snapshotMarket} page={page} />
}

function KoreaBoards({ page, boxSize }: { page: MobilePage | null; boxSize: number }) {
  return <Boards data={useKoreaMobileData(true)} page={page} boxSize={boxSize} />
}

function SnapshotBoards({ market, page, boxSize }: { market: SnapshotMarket; page: MobilePage | null; boxSize: number }) {
  return <Boards data={useSnapshotMobileData(market)} page={page} boxSize={boxSize} />
}

function Boards({ data, page, boxSize }: { data: MobileMarketData; page: MobilePage | null; boxSize: number }) {
  const { market, mapPreview, filteredNodes, isIndexPending, colors } = data
  const { label, state, indexBars } = market
  const isLoading = state.status === 'loading'
  if (page === 'MAP') return <MobileMapPreview label={label} state={state} isLoading={isLoading} mapPreview={mapPreview} boxSizeRatio={normalizeMobileBoxSizeRatio(boxSize)} />
  if (page === 'GRAPH') return <MobileGraphPreview label={label} state={state} nodes={filteredNodes} indexBars={indexBars} isLoading={isLoading || isIndexPending} colors={colors} />
  return null
}

function KoreaCalendarPreview({ page }: { page: MobilePage | null }) {
  const [month] = useShownMonth()
  return <CalendarBoard market="KOREA" month={month} source={useKoreaCalendar(month)} page={page} />
}

function SnapshotCalendarPreview({ market, page }: { market: SnapshotMarket; page: MobilePage | null }) {
  const [month] = useShownMonth()
  return <CalendarBoard market={market} month={month} source={useSnapshotCalendar(market, month)} page={page} />
}

function CalendarBoard({ market, month, source, page }: { market: MarketId; month: string | null; source: CalendarSource; page: MobilePage | null }) {
  if (page !== 'CALENDAR') return null
  return (
    <div data-page-preview={page} className="absolute inset-0 overflow-hidden bg-ui-background">
      <MobileCalendarBoard market={market} month={month} source={source} direction={lastCalendarView.direction} isRanking={lastCalendarView.isRanking} isPreview />
    </div>
  )
}
