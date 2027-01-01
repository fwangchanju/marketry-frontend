import type { MarketValueTierItem, HeatmapItem } from '@/types/api'

// 등급명 제외와 금액 범위 제외를 함께 전달한다. 기존 Set만 넘기는 호출자는 등급명 기준을 유지한다.
export type MarketValueExclusions = Set<string> & {
  marketValueRange?: { min: number; max: number | null }
}

export function isMarketValueExcluded(
  item: Pick<HeatmapItem, 'marketValueTier' | 'totalMarketValue'>,
  exclusions: MarketValueExclusions,
): boolean {
  const range = exclusions.marketValueRange
  return range
    ? item.totalMarketValue < range.min || (range.max !== null && item.totalMarketValue >= range.max)
    : exclusions.has(item.marketValueTier)
}

// 한국 막대: 전체 · 500억 · 1천억 · 2천억 · 5천억 · 1조 · 5조 · 500조(2027-01-01 사용자 결정).
// 이름이 있는 칸(5천억·5조·500조)은 서버의 등급 정의를 그대로 쓰고, 여기서는 이름 없는 칸만 더한다.
export function marketValueSliderSteps(tiers: MarketValueTierItem[]): MarketValueTierItem[] {
  if (tiers.length === 0) return []
  const extra = [50_000_000_000, 100_000_000_000, 200_000_000_000, 1_000_000_000_000]
    .filter(value => value > tiers[0].thresholdValue && !tiers.some(tier => tier.thresholdValue === value))
    .map((thresholdValue, index) => ({ id: -index - 1, label: '', thresholdValue, isExcludedByDefault: false }))
  return [...tiers, ...extra].sort((a, b) => a.thresholdValue - b.thresholdValue)
}

// 시가총액 구간 정의는 더 이상 프론트 하드코딩이 아니라 GET /map/value-tiers 조회 결과
// (useMarketValueTiers)를 그대로 쓴다 — thresholdValue 오름차순으로 내려온다는 게 백엔드 계약.
// 이 파일은 그 목록을 필터링에 쓰기 위한 순수 변환 함수만 모아둔다.

// 화면 진입 시 필터 토글의 초기 상태 — 이후 사용자가 바꾼 상태는 프론트가 직접 관리(세션스토리지)한다.
export function defaultExcludedTierLabels(tiers: MarketValueTierItem[]): Set<string> {
  return new Set(tiers.filter(tier => tier.isExcludedByDefault).map(tier => tier.label))
}
