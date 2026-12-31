import type { ClassificationMarket } from '@/utils/markets'
import type { ChangeRateMode } from '@/api/heatmap'
import type { TaxonomySource } from '@/utils/taxonomyNames'
import type { MarketQuery } from '@/types/api'

export const marketSummaryKeys = {
  all: ['summary'] as const,
  summary: () => [...marketSummaryKeys.all, 'summary'] as const,
}

export const heatmapKeys = {
  all: ['map'] as const,
  tradingSchedule: (date: string) => [...heatmapKeys.all, 'trading-schedule', date] as const,
  koreanHolidays: (month: string) => [...heatmapKeys.all, 'holidays', month] as const,
  // exclude 필터링이 프론트로 옮겨오면서 백엔드는 항상 전체 트리를 내려주므로, isExclude는 쿼리에서 뺐다.
  // snapshotTime은 달력에서 지난 날짜를 골랐을 때만 있다(없으면 최신).
  map: (
    market: MarketQuery,
    source: TaxonomySource,
    nxtOnly: boolean,
    basis: ChangeRateMode = 'daily',
    snapshotTime: string | null = null,
    includeSuspended = false,
  ) => [...heatmapKeys.all, 'map', market, source, nxtOnly, basis, snapshotTime, includeSuspended] as const,
  priceAdjustments: (from: string, to: string) => [...heatmapKeys.all, 'price-adjustments', from, to] as const,
  tradingDayGap: (from: string, to: string) => [...heatmapKeys.all, 'trading-day-gap', from, to] as const,
  snapshotDays: (market: MarketQuery, month: string) => [...heatmapKeys.all, 'snapshot-days', market, month] as const,
  monthCloses: (month: string) => [...heatmapKeys.all, 'month-closes', month] as const,
  scale: () => [...heatmapKeys.all, 'scale'] as const,
  notices: () => [...heatmapKeys.all, 'notices'] as const,
  valueTiers: () => [...heatmapKeys.all, 'value-tiers'] as const,
  stockCatalog: () => [...heatmapKeys.all, 'stock-catalog'] as const,
  nxtBlockedStocks: () => [...heatmapKeys.all, 'nxt-blocked-stocks'] as const,
  // GRAPH 페이지의 now·before 쌍 쿼리 키 — now.snapshotTime이 바뀌면(새 tick) 새 쌍을 받는다.
  // market·source·beforeMinutes가 바뀌면(사용자 조작) 직전 쌍을 placeholder로 쓰지 않는다.
  sectorPair: (
    market: MarketQuery,
    source: TaxonomySource,
    nxtOnly: boolean,
    beforeMinutes: number,
    nowSnapshotTime: string | null,
    basis: ChangeRateMode = 'daily',
    afterHoursStart?: string | null,
  ) => [...heatmapKeys.all, 'sectorPair', market, source, nxtOnly, beforeMinutes, nowSnapshotTime, basis, afterHoursStart] as const,
}

export const authKeys = {
  all: ['auth'] as const,
  session: () => [...authKeys.all, 'session'] as const,
}

const marketKey = (market: ClassificationMarket) => (market === 'KOREA' ? [] : [market])

export const mineKeys = {
  all: ['mine'] as const,
  // 한국 키는 시장을 붙이지 않아 지금 캐시와 같다. 일본·미국은 시장을 붙여 나눈다.
  sectors: (market: ClassificationMarket) => [...mineKeys.all, 'sectors', ...marketKey(market)] as const,
  sectorDeletePreview: (id: number) => [...mineKeys.all, 'sector-delete-preview', id] as const,
  snapshots: (market: ClassificationMarket) => [...mineKeys.all, 'snapshots', ...marketKey(market)] as const,
  currentSnapshot: (market: ClassificationMarket) => [...mineKeys.all, 'current-snapshot', ...marketKey(market)] as const,
  stockSectors: () => [...mineKeys.all, 'stock-sectors'] as const,
  stockAssignments: (market: ClassificationMarket) => [...mineKeys.all, 'stock-assignments', market] as const,
  scale: () => [...mineKeys.all, 'scale'] as const,
  valueTiers: () => [...mineKeys.all, 'value-tiers'] as const,
}

export const userPreferenceKeys = {
  all: ['user-preferences'] as const,
  preferences: () => [...userPreferenceKeys.all, 'preferences'] as const,
}
