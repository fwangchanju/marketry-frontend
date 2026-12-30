// 시가총액 범위 두 벌(2026-12-30 사용자 결정) — 1번은 원래 저장 이름(tierRangeMinValue·MaxValue)을 그대로 쓰고, 2번과 켜진 번호만 새 이름으로 더한다.
// 관리 기본값과 텔레그램 지도는 늘 1번이다.
export type TierRangeSlot = 0 | 1
export const TIER_RANGE_SLOT_ITEM = 'tierRangeSlot'
export const SECOND_TIER_MIN_ITEM = 'tierRange2MinValue'
export const SECOND_TIER_MAX_ITEM = 'tierRange2MaxValue'

// 2번의 처음 범위. 1번 기본값(한국 5,000억 이상, 다른 국가 상위 300개)과 겹치지 않게 그 아래부터다. 한국은 5,000억 미만 ~ 1,000억 이상, 다른 국가는 전체가 500개라 나머지 전부인 301위 ~ 500위다(2026-12-30 사용자 결정).
export const SECOND_TIER_KOREA = { min: 100_000_000_000, max: 500_000_000_000 } as const
export const SECOND_TIER_SNAPSHOT = { count: 500, skip: 300 } as const

export function toTierRangeSlot(stored: unknown): TierRangeSlot {
  return stored === 1 ? 1 : 0
}
