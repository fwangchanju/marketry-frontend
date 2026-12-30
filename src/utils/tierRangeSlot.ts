// 시가총액 범위 두 벌(2026-12-30 사용자 결정) — 1번은 원래 저장 이름(tierRangeMinValue·MaxValue)을 그대로 쓰고, 2번과 켜진 번호만 새 이름으로 더한다.
// 관리 기본값과 텔레그램 지도는 늘 1번이다.
export type TierRangeSlot = 0 | 1
export const TIER_RANGE_SLOTS: readonly TierRangeSlot[] = [0, 1]
export const TIER_RANGE_SLOT_ITEM = 'tierRangeSlot'
export const SECOND_TIER_MIN_ITEM = 'tierRange2MinValue'
export const SECOND_TIER_MAX_ITEM = 'tierRange2MaxValue'

// 2번의 처음 범위. 한국은 1조 미만 ~ 1,000억 이상, 다른 국가는 101위 ~ 500위.
export const SECOND_TIER_KOREA = { min: 100_000_000_000, max: 1_000_000_000_000 } as const
export const SECOND_TIER_SNAPSHOT = { count: 500, skip: 100 } as const

export function toTierRangeSlot(stored: unknown): TierRangeSlot {
  return stored === 1 ? 1 : 0
}
