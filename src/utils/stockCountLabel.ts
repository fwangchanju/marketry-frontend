import { toCount } from './format.ts'
import { SUSPENDED_SECTOR_NAME } from './protectedSector.ts'
import type { MarketId } from '@/markets/marketContract'

// 설정창 상단의 "n/m종목" 양식. 화면·시장과 관계없이 두 값 모두 같은 쉼표 표기를 쓴다.
// 시간대 필터나 시장별 데이터 출처로 값이 달라지는 건 각 화면의 계산에 남긴다.
export function formatStockCountLabel(visibleCount: number, totalCount: number): string {
  return `${toCount(visibleCount)}/${toCount(totalCount)}종목`
}

// 설정창 상단의 종목 수에 마우스를 올리면 뜨는 설명. 미국은 종목을 고르는 기준을 적는다(2027-01-01 사용자 결정).
const STOCK_COUNT_HINTS: Partial<Record<MarketId, string>> = {
  USA: 'S&P 500 + 거래대금 200위\n~~최근 60거래일 기준~~',
}

// 한국은 연속 5거래일 이상 거래가 정지돼 지도·평균에서 늘 빠지는 종목 수를 적는다(그룹 제외 목록에 있던 것, 2027-01-01 사용자 결정).
export function stockCountHintOf(market: MarketId, suspendedStockCount: number | null): string | undefined {
  return STOCK_COUNT_HINTS[market] ?? (suspendedStockCount ? `${SUSPENDED_SECTOR_NAME} ${toCount(suspendedStockCount)}종목 제외` : undefined)
}
