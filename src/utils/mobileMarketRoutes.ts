// MOBILE 세 페이지(MAP·GRAPH·CALENDAR)의 나라 순서와 주소. 툴바 시장 배지와
// 위아래 밀기 나라 이동이 같은 목록을 쓴다. 순서는 한국 → 일본 → 대만 → 미국이고 끝에서는 처음으로 돌아간다.
import type { MarketFlag } from '@/utils/marketFlag'
import { MARKET_LABEL } from '@/utils/marketOptions'
import { isAdminOnlyMarketPath, snapshotMarketInfo } from '@/utils/markets'

// 주소에 쓰는 시장 이름(/map/korea 등). PC·MOBILE·CHART가 함께 쓴다.
export type RouteMarket = 'korea' | 'japan' | 'usa' | 'taiwan'

export const MOBILE_MARKET_OPTIONS: { key: RouteMarket; label: string; path: string; graphPath: string; calendarPath: string }[] = [
  { key: 'korea', label: '한국', path: '/map/korea', graphPath: '/graph/korea', calendarPath: '/calendar/korea' },
  { key: 'japan', label: '일본', path: '/map/japan', graphPath: '/graph/japan', calendarPath: '/calendar/japan' },
  { key: 'taiwan', label: '대만', path: '/map/taiwan', graphPath: '/graph/taiwan', calendarPath: '/calendar/taiwan' },
  { key: 'usa', label: '미국', path: '/map/usa', graphPath: '/graph/usa', calendarPath: '/calendar/usa' },
]

// 좌우로 미는 순서. 왼쪽으로 밀면 다음 페이지이고 끝에서는 처음으로 돌아간다(2027-01-02 사용자 결정, CALENDAR 추가).
const MOBILE_PAGES = ['MAP', 'GRAPH', 'CALENDAR'] as const
export type MobilePage = (typeof MOBILE_PAGES)[number]

export function adjacentMobilePage(current: MobilePage, direction: 'next' | 'previous'): MobilePage {
  const count = MOBILE_PAGES.length
  return MOBILE_PAGES[(MOBILE_PAGES.indexOf(current) + (direction === 'next' ? 1 : count - 1)) % count]
}

// 지금 보던 페이지 종류를 그대로 두고 나라만 바꾼 주소(종목 지도는 종목 지도로, 그룹 등락률은 그룹 등락률로, 달력은 달력으로).
export function mobileMarketPath(market: RouteMarket, pathname: string): string {
  const option = MOBILE_MARKET_OPTIONS.find(item => item.key === market) ?? MOBILE_MARKET_OPTIONS[0]
  if (pathname.startsWith('/graph/')) return option.graphPath
  if (pathname.startsWith('/calendar/')) return option.calendarPath
  return option.path
}

export function mobileCalendarPath(market: RouteMarket): string {
  return mobileMarketPath(market, '/calendar/')
}

export function adjacentMobileMarket(current: RouteMarket, direction: 'next' | 'previous', isAdmin: boolean): RouteMarket {
  const options = MOBILE_MARKET_OPTIONS.filter(item => isAdmin || !isAdminOnlyMarketPath(item.path))
  const count = options.length
  const index = Math.max(0, options.findIndex(item => item.key === current))
  return options[(index + (direction === 'next' ? 1 : count - 1)) % count].key
}

// 위아래로 밀 때 따라오는 다음 판에 보이는 국기와 시장 이름(툴바 시장 배지와 같은 글자).
export const MOBILE_MARKET_BADGE: Record<RouteMarket, { flag: MarketFlag; label: string }> = {
  korea: { flag: 'KR', label: MARKET_LABEL.ALL_STOCK },
  japan: { flag: 'JP', label: snapshotMarketInfo('JAPAN').badgeLabel },
  taiwan: { flag: 'TW', label: snapshotMarketInfo('TAIWAN').badgeLabel },
  usa: { flag: 'US', label: snapshotMarketInfo('USA').badgeLabel },
}
