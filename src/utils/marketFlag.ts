import { SNAPSHOT_SEGMENT_PATTERN, snapshotMarketBySegment, type SnapshotMarket } from './markets.ts'

// PC 툴바 시장 배지(ToolbarModeText) 윗변에 걸치는 국기. 한국 시장(KOREA·KOSPI·KOSDAQ)은 모두 태극기 하나다. 중국과 유럽은 HOME의 주요 일정에만 쓴다.
export type MarketFlag = 'KR' | 'JP' | 'US' | 'TW' | 'CN' | 'EU'

export const KOREA_FLAG: MarketFlag = 'KR'

const FLAG_BY_MARKET: Record<SnapshotMarket, MarketFlag> = { JAPAN: 'JP', USA: 'US', TAIWAN: 'TW' }

export function flagOfSnapshotMarket(market: SnapshotMarket): MarketFlag {
  return FLAG_BY_MARKET[market]
}

const MARKET_PAGE_PATTERN = /^\/(map|graph|chart|calendar|trend|group|stock)(\/|$)/
const SNAPSHOT_SEGMENT = new RegExp(`/(${SNAPSHOT_SEGMENT_PATTERN})(/|$)`)

// 지금 보는 화면의 시장 국기. 시장 화면(지도·그래프·차트·달력·추세·그룹·종목)에서만 있고, 국가가 없는 HOME·TEST와 어드민·정보·프로필 같은 화면에는 없다(null).
// 시장 목록은 내 기준 표시(?mode=MINE)가 붙은 주소를 넘기므로 물음표 뒤는 떼고 본다.
export function flagForPath(path: string): MarketFlag | null {
  const pathname = path.split(/[?#]/, 1)[0]
  if (MARKET_PAGE_PATTERN.test(pathname) === false) return null
  const snapshot = snapshotMarketBySegment(SNAPSHOT_SEGMENT.exec(pathname)?.[1] ?? null)
  return snapshot ? flagOfSnapshotMarket(snapshot.id) : KOREA_FLAG
}
