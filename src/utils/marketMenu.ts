import type { MarketQuery } from '@/types/api'
import { MARKET_OPTIONS } from '@/utils/marketOptions'
import { marketRoute } from '@/utils/marketRoute'
import { SNAPSHOT_MARKET_LIST, snapshotRoute, type SnapshotMarket } from '@/utils/markets'
import { withMineMode } from '@/utils/modeParam'

// 시장 배지를 누르면 열리는 목록. 한국 시장(KOREA·KOSPI·KOSDAQ)을 기본으로 하고,
// includeSnapshotMarkets이면 일본·대만·미국을 더한다.
export function marketMenu(basePath: '/map' | '/graph', current: MarketQuery | SnapshotMarket, includeSnapshotMarkets = false) {
  // KOSPI·KOSDAQ은 KOREA 아래 단계라 들여쓰기로 보여 준다.
  // 드롭다운에서는 KOSPI·KOSDAQ 항목을 숨긴다(목록 정의와 주소는 그대로 둔다).
  const korea = MARKET_OPTIONS.filter(option => option.market === 'ALL_STOCK').map(option => ({ label: option.label, to: marketRoute(basePath, option.market), active: option.market === current, indent: false }))
  if (!includeSnapshotMarkets) return korea
  return [
    ...korea,
    ...SNAPSHOT_MARKET_LIST.map(market => ({ label: market.menuLabel, to: snapshotRoute(basePath, market.id), active: current === market.id, special: false })),
  ]
}

// 그룹·종목 화면의 목록. KOREA는 /group/korea·/stock/korea이고, 일본·미국은 같은 종류의 주소를 쓴다.
// includeSnapshotMarkets이면 일본·대만·미국을 더한다.
// 내 기준 모드(?mode=MINE)에서 다른 시장으로 옮겨도 내 기준이 유지되도록, isMine이면 모든 항목 주소에 ?mode=MINE을 붙인다.
export function sheetMenu(kind: 'group' | 'stock', current: 'KOREA' | SnapshotMarket, includeSnapshotMarkets: boolean, isMine = false) {
  const withMode = (path: string) => (isMine ? withMineMode(path) : path)
  const items = [{ label: 'KOREA', to: withMode(`/${kind}/korea`), active: current === 'KOREA', indent: false, special: false }]
  if (!includeSnapshotMarkets) return items
  return [
    ...items,
    ...SNAPSHOT_MARKET_LIST.map(market => ({ label: market.menuLabel, to: withMode(snapshotRoute(`/${kind}`, market.id)), active: current === market.id, special: false })),
  ]
}

// CALENDAR·TREND의 목록.
export function calendarMenu(current: 'KOREA' | SnapshotMarket, basePath: '/calendar' | '/trend' = '/calendar') {
  return [
    { label: 'KOREA', to: `${basePath}/korea`, active: current === 'KOREA' },
    ...SNAPSHOT_MARKET_LIST.map(market => ({ label: market.menuLabel, to: snapshotRoute(basePath, market.id), active: current === market.id })),
  ]
}

// 글 페이지(INFO)의 목록. 화면 아래 줄의 안내 링크(이용약관·개인정보처리방침·데이터·가이드·문의)와 같은 순서이고 글자는 각 화면의 배지 제목이다.
export const INFO_MENU_ITEMS = [
  { label: 'TERMS', to: '/info/terms' },
  { label: 'PRIVACY', to: '/info/privacy' },
  { label: 'SOURCE', to: '/info/source' },
  { label: 'GUIDE', to: '/info/guide' },
  { label: 'CONTACT', to: '/info/contact' },
] as const

export function infoMenu(current: string) {
  return INFO_MENU_ITEMS.map(item => ({ ...item, active: item.label === current }))
}

// 어드민 화면의 목록. 상단 메뉴의 Admin 항목과 같은 다섯 개다.
export function adminMenu(current: 'MEMBER' | 'STATS' | 'MESSAGE' | 'DEFAULT' | 'BANNER') {
  const items: { label: 'MEMBER' | 'STATS' | 'MESSAGE' | 'DEFAULT' | 'BANNER'; to: string }[] = [
    { label: 'STATS', to: '/admin/stats' },
    { label: 'MEMBER', to: '/admin/member' },
    { label: 'BANNER', to: '/admin/banner' },
    { label: 'DEFAULT', to: '/admin/default' },
    { label: 'MESSAGE', to: '/admin/message' },
  ]
  return items.map(item => ({ ...item, active: item.label === current }))
}

// TEST 화면의 목록. 공개 전이라 관리자만 연다(2027-01-02 사용자 결정).
export function testMenu(current: 'TONIGHT' | 'COUNTRY' | 'COMPARE') {
  return [
    { label: 'TONIGHT', to: '/test/tonight', active: current === 'TONIGHT' },
    { label: 'COUNTRY', to: '/test/country', active: current === 'COUNTRY' },
    { label: 'COMPARE', to: '/test/compare', active: current === 'COMPARE' },
  ]
}
