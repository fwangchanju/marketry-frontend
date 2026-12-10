import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getSectors,
  resetCustomClassification,
  createSector,
  renameSector,
  reparentSector,
  getSectorDeletePreview,
  deleteSector,
  assignStockSector,
  updateStockAlias,
  bulkAssignStockSector,
  getStockSectors,
  getStockAssignments,
} from '@/api/custom'
import { customHeatmapKeys, heatmapKeys } from './queryKeys'
import { STATIC_REFERENCE_CACHE, INFREQUENT_DATA_CACHE } from './cacheConfig'
import type { StockSectorListItem } from '@/types/api'
import type { ClassificationMarket } from '@/utils/markets'

interface StockSectorListResponse {
  snapshotTime: string | null
  items: StockSectorListItem[]
}

// 내 기준 지도·그래프 데이터를 다시 받게 한다. 한국은 지도 응답을, 일본·미국은 종목 배정 목록을 다시 받는다.
export function invalidateCustomTaxonomy(queryClient: ReturnType<typeof useQueryClient>, market: ClassificationMarket) {
  if (market !== 'KOREA') {
    // 설정창 맨 아래 내 기준 수정 시각도 다시 받는다.
    void queryClient.invalidateQueries({ queryKey: ['overseas-time', market] })
    return queryClient.invalidateQueries({ queryKey: customHeatmapKeys.stockAssignments(market) })
  }
  return queryClient.invalidateQueries({
    queryKey: heatmapKeys.all,
    predicate: ({ queryKey }) =>
      (queryKey[1] === 'map' || queryKey[1] === 'sectorPair') && queryKey[3] === 'MINE',
  })
}

export function useCustomSectors(options: { enabled?: boolean; market: ClassificationMarket }) {
  const market = options.market
  return useQuery({
    queryKey: customHeatmapKeys.sectors(market),
    queryFn: () => getSectors(market),
    enabled: options?.enabled ?? true,
    ...INFREQUENT_DATA_CACHE,
  })
}

export function useResetCustomClassification(market: ClassificationMarket) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => resetCustomClassification(market),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customHeatmapKeys.sectors(market) })
      if (market === 'KOREA') queryClient.invalidateQueries({ queryKey: customHeatmapKeys.stockSectors() })
      invalidateCustomTaxonomy(queryClient, market)
    },
    meta: { skipGlobalError: true },
  })
}

export function useSectorDeletePreview(market: ClassificationMarket) {
  return useMutation({
    mutationFn: (id: number) => getSectorDeletePreview(id, market),
    meta: { skipGlobalError: true },
  })
}

export function useCreateSector(options: { skipGlobalError?: boolean; deferInvalidation?: boolean; market: ClassificationMarket }) {
  const queryClient = useQueryClient()
  const market = options.market
  return useMutation({
    meta: { failure: '그룹을 추가하지 못했습니다.', skipGlobalError: options?.skipGlobalError },
    mutationFn: ({ name, parentId }: { name: string; parentId: number | null }) => createSector(name, parentId, market),
    onSuccess: () => {
      if (options?.deferInvalidation) return
      queryClient.invalidateQueries({ queryKey: customHeatmapKeys.sectors(market) })
      invalidateCustomTaxonomy(queryClient, market)
    },
    onError: () => {
      if (!options?.deferInvalidation) return queryClient.invalidateQueries({ queryKey: customHeatmapKeys.sectors(market) })
    },
  })
}

export function useRenameSector(market: ClassificationMarket) {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: '그룹명을 바꾸지 못했습니다.' },
    mutationFn: ({ id, name }: { id: number; name: string }) => renameSector(id, name, market),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customHeatmapKeys.sectors(market) })
      invalidateCustomTaxonomy(queryClient, market)
    },
  })
}

export function useReparentSector(market: ClassificationMarket) {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: '그룹을 옮기지 못했습니다.' },
    mutationFn: ({ id, parentId }: { id: number; parentId: number | null }) => reparentSector(id, parentId, market),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customHeatmapKeys.sectors(market) })
      invalidateCustomTaxonomy(queryClient, market)
    },
  })
}

export function useDeleteSector(market: ClassificationMarket) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, expectedMoveCount }: { id: number; expectedMoveCount: number }) => deleteSector(id, expectedMoveCount, market),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customHeatmapKeys.sectors(market) })
      // 담겨 있던 종목이 분류에서 빠지므로 종목 표의 분류도 다시 받는다.
      if (market === 'KOREA') queryClient.invalidateQueries({ queryKey: customHeatmapKeys.stockSectors() })
      invalidateCustomTaxonomy(queryClient, market)
    },
    meta: { skipGlobalError: true },
  })
}

// 서버 재조회 대신 캐시에 있는 그 종목의 sectorId만 직접 패치한다 — 화면에 보이는 대/중/소분류는
// sectorId를 섹터 트리에서 찾아 렌더 시점에 계산하므로 이 필드만 바꿔도 바로 정확히 반영된다.
// 재조회(invalidate)를 하면 필터링 중이던 목록에서 방금 바꾼 종목이 새 섹터 기준으로 곧장
// 걸러져 사라져버리는 문제가 있었다 — 목록 자체(필터링된 종목 집합)를 다시 계산하는 건 필터 조건을
// 바꾸거나 명시적으로 새로고침할 때만 일어나야 한다.
function patchStockSectorId(queryClient: ReturnType<typeof useQueryClient>, stockCodes: string[], sectorId: number | null, market: ClassificationMarket, deferInvalidation = false) {
  const stockCodeSet = new Set(stockCodes)
  if (market !== 'KOREA') {
    queryClient.setQueryData<Record<string, number>>(customHeatmapKeys.stockAssignments(market), old =>
      old ? (sectorId === null ? Object.fromEntries(Object.entries(old).filter(([code]) => !stockCodeSet.has(code))) : { ...old, ...Object.fromEntries(stockCodes.map(code => [code, sectorId])) }) : old,
    )
    return
  }
  queryClient.setQueryData<StockSectorListResponse>(customHeatmapKeys.stockSectors(), old =>
    old
      ? { ...old, items: old.items.map(item => (stockCodeSet.has(item.stockCode) ? { ...item, sectorId } : item)) }
      : old,
  )
  if (!deferInvalidation) invalidateCustomTaxonomy(queryClient, market)
}

export function useAssignStockSector(market: ClassificationMarket) {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: '종목의 그룹을 바꾸지 못했습니다.' },
    mutationFn: ({ stockCode, sectorId }: { stockCode: string; sectorId: number | null }) =>
      assignStockSector(stockCode, sectorId, market),
    onSuccess: (_data, { stockCode, sectorId }) => patchStockSectorId(queryClient, [stockCode], sectorId, market),
  })
}

export function useBulkAssignStockSector(options: { skipGlobalError?: boolean; deferInvalidation?: boolean; market: ClassificationMarket }) {
  const queryClient = useQueryClient()
  const market = options.market
  return useMutation({
    meta: { failure: '종목의 그룹을 바꾸지 못했습니다.', skipGlobalError: options?.skipGlobalError },
    mutationFn: ({ stockCodes, sectorId }: { stockCodes: string[]; sectorId: number | null }) =>
      bulkAssignStockSector(stockCodes, sectorId, market),
    onSuccess: (data, { stockCodes, sectorId }) => {
      const failed = new Set(data.failedStockCodes)
      patchStockSectorId(queryClient, stockCodes.filter(code => !failed.has(code)), sectorId, market, options?.deferInvalidation)
    },
    // 응답을 못 받은 요청도 서버에는 적용됐을 수 있으므로 실제 값을 다시 받는다.
    onError: () => {
      if (!options?.deferInvalidation) return queryClient.invalidateQueries({ queryKey: market === 'KOREA' ? customHeatmapKeys.stockSectors() : customHeatmapKeys.stockAssignments(market) })
    },
  })
}

export function useUpdateStockAlias() {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: '종목 약칭을 바꾸지 못했습니다.' },
    mutationFn: ({ stockCode, alias }: { stockCode: string; alias: string | null }) =>
      updateStockAlias(stockCode, alias),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: customHeatmapKeys.stockSectors() }),
  })
}

// 종목마다 배정된 업종 번호 — 일본·미국 내 기준 표가 쓴다.
export function useStockAssignments(market: ClassificationMarket, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: customHeatmapKeys.stockAssignments(market),
    queryFn: () => getStockAssignments(market),
    enabled: options?.enabled ?? true,
    ...STATIC_REFERENCE_CACHE,
  })
}

export function useStockSectors(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: customHeatmapKeys.stockSectors(),
    queryFn: getStockSectors,
    enabled: options?.enabled ?? true,
    ...STATIC_REFERENCE_CACHE,
  })
}
