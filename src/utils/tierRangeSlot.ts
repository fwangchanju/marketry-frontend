// 시가총액 범위 세 벌(2026-12-30 두 벌, 2027-01-01 3번 추가, 사용자 결정) — 1번은 원래 저장 이름(tierRangeMinValue·MaxValue)을 그대로 쓰고, 2번·3번과 켜진 번호만 새 이름으로 더한다.
// 한국에만 있다. 일본·대만·미국은 화면 종목이 500개 안팎이라 나누지 않는다(2026-12-31 사용자 결정).
// 관리 기본값과 텔레그램 지도는 늘 1번이다.
export type TierRangeSlot = 0 | 1 | 2
export const TIER_RANGE_SLOTS: readonly TierRangeSlot[] = [0, 1, 2]
export const TIER_RANGE_SLOT_ITEM = 'tierRangeSlot'
export const SECOND_TIER_MIN_ITEM = 'tierRange2MinValue'
export const SECOND_TIER_MAX_ITEM = 'tierRange2MaxValue'
export const THIRD_TIER_MIN_ITEM = 'tierRange3MinValue'
export const THIRD_TIER_MAX_ITEM = 'tierRange3MaxValue'

// 처음 범위는 겹치지 않게 이어진다(2027-01-01 사용자 결정): 1번 5,000억 이상(관리 기본값), 2번 1,000억 이상 ~ 5,000억 미만, 3번 500억 이상 ~ 1,000억 미만.
export const SECOND_TIER_KOREA = { min: 100_000_000_000, max: 500_000_000_000 } as const
export const THIRD_TIER_KOREA = { min: 50_000_000_000, max: 100_000_000_000 } as const

export function toTierRangeSlot(stored: unknown): TierRangeSlot {
  return stored === 1 || stored === 2 ? stored : 0
}
