// 한국 밖 시장(지금은 일본·미국, 앞으로 대만 등)의 기본 정보를 적는 한 곳.
// 주소 조각·배지 글자·목록 이름을 여기만 고치면 주소 함수(`snapshotRoute`)·배지 목록(`marketMenu`·`customMenu`)·상단 메뉴·SUMMARY 라우트가 따라온다.
// 시장을 하나 더하려면 아래 목록에 한 줄을 더하고, 그 시장의 화면·데이터(지도·그래프·섹터·주식·SUMMARY)를 붙이면 된다.
// 한국 시장(KOREA·KOSPI·KOSDAQ)은 하위 단계가 있어서 `marketOptions.ts`·`marketRoute.ts`가 따로 맡는다.
// modes: MARKETRY 말고 더 고를 수 있는 Mode. 모든 시장에 거래소(KRX) 칸과 내 기준이 있다.
// exchangeName: 거래소 칸의 이름. 일본·미국은 야후파이낸스 대분류를 쓴다(2026-12-11 사용자 결정).
// 목록 순서가 화면의 나라 순서다(한국 → 일본 → 대만 → 미국, 2026-12-11 사용자 결정).
export const SNAPSHOT_MARKET_LIST = [
  // dateHint: 날짜 배지에 마우스를 올렸을 때의 안내(저장 날짜가 현지 거래일인 시장만).
  // 배지 글자: 툴바 맨 왼쪽 시장 배지에 쓴다. 목록 이름: 배지를 눌렀을 때 열리는 시장 목록에 쓴다(KOREA·JAPAN·USA).
  { id: 'JAPAN', routeSegment: 'japan', badgeLabel: 'NIKKEI 225', menuLabel: 'JAPAN', dateHint: undefined, modes: ['KRX', 'MINE'], exchangeName: '야후파이낸스' },
  { id: 'TAIWAN', routeSegment: 'taiwan', badgeLabel: 'T-STOCK', menuLabel: 'TAIWAN', dateHint: undefined, modes: ['KRX', 'MINE'], exchangeName: '대만거래소' },
  { id: 'USA', routeSegment: 'usa', badgeLabel: 'S&P 500', menuLabel: 'USA', dateHint: undefined, modes: ['KRX', 'MINE'], exchangeName: '야후파이낸스' },
] as const

export type SnapshotMarket = (typeof SNAPSHOT_MARKET_LIST)[number]['id']
// 회원 분류(내 기준·MARKETRY 업데이트)를 나누는 시장 — 한국과 스냅샷 시장.
export type ClassificationMarket = 'KOREA' | SnapshotMarket
export type SnapshotMarketInfo = (typeof SNAPSHOT_MARKET_LIST)[number]

// 공개 전이라 관리자에게만 보이는 시장의 주소 조각. 지금은 없다(대만은 2026-12-11에 공개했다). 새 시장을 넣을 때는 서버 AuthConfiguration의 규칙도 함께 맞춘다.
const ADMIN_ONLY_SEGMENTS: readonly string[] = []

export function isAdminOnlyMarketPath(pathname: string): boolean {
  return ADMIN_ONLY_SEGMENTS.includes(/^\/(?:map|graph|summary|sector|stock|chart)\/([^/?]+)/.exec(pathname)?.[1] ?? '')
}

// 스냅샷 시장 화면의 주소 앞 조각. 시장 이름이 뒤에 붙는다(/map/japan, /summary/usa, /sector/japan …).
export type SnapshotBasePath = '/map' | '/graph' | '/summary' | '/sector' | '/stock'

export function snapshotMarketInfo(id: SnapshotMarket): SnapshotMarketInfo {
  return SNAPSHOT_MARKET_LIST.find(market => market.id === id) as SnapshotMarketInfo
}

// 주소의 시장 조각(japan·usa …)으로 시장을 찾는다. 스냅샷 시장이 아니면 null이다.
export function snapshotMarketBySegment(segment: string | null | undefined): SnapshotMarketInfo | null {
  return SNAPSHOT_MARKET_LIST.find(market => market.routeSegment === segment) ?? null
}

// 이 주소의 시장이 쓰는 거래소 칸 이름. 한국과 시장이 없는 주소(가이드)는 한국거래소다.
export function exchangeNameOf(pathname: string): string {
  return snapshotMarketBySegment(/^\/(?:map|graph|summary|sector|stock)\/([^/?]+)/.exec(pathname)?.[1])?.exchangeName ?? '한국거래소'
}

export function snapshotRoute(basePath: SnapshotBasePath, id: SnapshotMarket): string {
  return `${basePath}/${snapshotMarketInfo(id).routeSegment}`
}

// 주소 속에서 시장 조각을 찾는 정규식에 넣는 스냅샷 시장 조각들(japan|usa …).
export const SNAPSHOT_SEGMENT_PATTERN = SNAPSHOT_MARKET_LIST.map(market => market.routeSegment).join('|')

// 대만의 상장(TWSE)·장외(TPEx) — 한국의 코스피·코스닥처럼 대만 주소 아래에 붙는다(/map/taiwan/twse, 2026-12-10 사용자 결정).
export const TAIWAN_LISTINGS = [
  { id: 'TWSE', routeSegment: 'twse', badgeLabel: 'TWSE' },
  { id: 'TPEX', routeSegment: 'tpex', badgeLabel: 'TPEx' },
] as const
export type TaiwanListing = (typeof TAIWAN_LISTINGS)[number]['id']

// 주소가 가리키는 상장·장외. 대만 전체나 다른 시장이면 null이다.
export function taiwanListingOf(pathname: string) {
  const segment = /^\/(?:map|graph|summary)\/taiwan\/([^/]+)\/?$/.exec(pathname)?.[1]
  return TAIWAN_LISTINGS.find(listing => listing.routeSegment === segment) ?? null
}

// 대만 상장·장외 주소에서 다른 화면으로 갈 때 그 구분을 유지한 주소. 그 밖에는 snapshotRoute와 같다.
export function snapshotRouteFrom(pathname: string, base: SnapshotBasePath, market: SnapshotMarket): string {
  const listing = market === 'TAIWAN' ? taiwanListingOf(pathname) : null
  return listing ? `${snapshotRoute(base, market)}/${listing.routeSegment}` : snapshotRoute(base, market)
}
