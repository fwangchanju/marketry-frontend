import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getGroups,
  resetMineClassification,
  createGroup,
  renameGroup,
  reparentGroup,
  getGroupDeletePreview,
  deleteGroup,
  assignStockGroup,
  updateStockAlias,
  bulkAssignStockGroup,
  getStockGroups,
  getStockAssignments,
} from '@/api/mine'
import { mineKeys, heatmapKeys } from './queryKeys'
import { STATIC_REFERENCE_CACHE, INFREQUENT_DATA_CACHE } from './cacheConfig'
import type { StockGroupListItem } from '@/types/api'
import type { ClassificationMarket } from '@/utils/markets'

interface StockGroupListResponse {
  snapshotTime: string | null
  items: StockGroupListItem[]
}

// 내 기준 지도·그래프 데이터를 다시 받게 한다. 한국은 지도 응답을, 일본·미국은 종목 배정 목록을 다시 받는다.
export function invalidateMineTaxonomy(queryClient: ReturnType<typeof useQueryClient>, market: ClassificationMarket) {
  if (market !== 'KOREA') {
    // 설정창 맨 아래 내 기준 수정 시각도 다시 받는다.
    void queryClient.invalidateQueries({ queryKey: ['edited-time', market] })
    return queryClient.invalidateQueries({ queryKey: mineKeys.stockAssignments(market) })
  }
  return queryClient.invalidateQueries({
    queryKey: heatmapKeys.all,
    predicate: ({ queryKey }) =>
      (queryKey[1] === 'map' || queryKey[1] === 'groupPair') && queryKey[3] === 'MINE',
  })
}

export function useMineGroups(options: { enabled?: boolean; market: ClassificationMarket }) {
  const market = options.market
  return useQuery({
    queryKey: mineKeys.groups(market),
    queryFn: () => getGroups(market),
    enabled: options?.enabled ?? true,
    ...INFREQUENT_DATA_CACHE,
  })
}

export function useResetMineClassification(market: ClassificationMarket) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => resetMineClassification(market),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mineKeys.groups(market) })
      if (market === 'KOREA') queryClient.invalidateQueries({ queryKey: mineKeys.stockGroups() })
      invalidateMineTaxonomy(queryClient, market)
    },
    meta: { skipGlobalError: true },
  })
}

export function useGroupDeletePreview(market: ClassificationMarket) {
  return useMutation({
    mutationFn: (id: number) => getGroupDeletePreview(id, market),
    meta: { skipGlobalError: true },
  })
}

export function useCreateGroup(options: { skipGlobalError?: boolean; deferInvalidation?: boolean; market: ClassificationMarket }) {
  const queryClient = useQueryClient()
  const market = options.market
  return useMutation({
    meta: { failure: '그룹을 추가하지 못했습니다.', skipGlobalError: options?.skipGlobalError },
    mutationFn: ({ name, parentId }: { name: string; parentId: number | null }) => createGroup(name, parentId, market),
    onSuccess: () => {
      if (options?.deferInvalidation) return
      queryClient.invalidateQueries({ queryKey: mineKeys.groups(market) })
      invalidateMineTaxonomy(queryClient, market)
    },
    onError: () => {
      if (!options?.deferInvalidation) return queryClient.invalidateQueries({ queryKey: mineKeys.groups(market) })
    },
  })
}

export function useRenameGroup(market: ClassificationMarket) {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: '그룹명을 바꾸지 못했습니다.' },
    mutationFn: ({ id, name }: { id: number; name: string }) => renameGroup(id, name, market),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mineKeys.groups(market) })
      invalidateMineTaxonomy(queryClient, market)
    },
  })
}

export function useReparentGroup(market: ClassificationMarket) {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: '그룹을 옮기지 못했습니다.' },
    mutationFn: ({ id, parentId }: { id: number; parentId: number | null }) => reparentGroup(id, parentId, market),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mineKeys.groups(market) })
      invalidateMineTaxonomy(queryClient, market)
    },
  })
}

export function useDeleteGroup(market: ClassificationMarket) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, expectedMoveCount }: { id: number; expectedMoveCount: number }) => deleteGroup(id, expectedMoveCount, market),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mineKeys.groups(market) })
      // 담겨 있던 종목이 분류에서 빠지므로 종목 표의 분류도 다시 받는다.
      if (market === 'KOREA') queryClient.invalidateQueries({ queryKey: mineKeys.stockGroups() })
      invalidateMineTaxonomy(queryClient, market)
    },
    meta: { skipGlobalError: true },
  })
}

// 서버 재조회 대신 캐시에 있는 그 종목의 sectorId만 직접 패치한다 — 화면에 보이는 대/중/소분류는
// sectorId를 그룹 트리에서 찾아 렌더 시점에 계산하므로 이 필드만 바꿔도 바로 정확히 반영된다.
// 재조회(invalidate)를 하면 필터링 중이던 목록에서 방금 바꾼 종목이 새 그룹 기준으로 곧장
// 걸러져 사라져버리는 문제가 있었다 — 목록 자체(필터링된 종목 집합)를 다시 계산하는 건 필터 조건을
// 바꾸거나 명시적으로 새로고침할 때만 일어나야 한다.
function patchStockGroupId(queryClient: ReturnType<typeof useQueryClient>, stockCodes: string[], sectorId: number | null, market: ClassificationMarket, deferInvalidation = false) {
  const stockCodeSet = new Set(stockCodes)
  if (market !== 'KOREA') {
    queryClient.setQueryData<Record<string, number>>(mineKeys.stockAssignments(market), old =>
      old ? (sectorId === null ? Object.fromEntries(Object.entries(old).filter(([code]) => !stockCodeSet.has(code))) : { ...old, ...Object.fromEntries(stockCodes.map(code => [code, sectorId])) }) : old,
    )
    return
  }
  queryClient.setQueryData<StockGroupListResponse>(mineKeys.stockGroups(), old =>
    old
      ? { ...old, items: old.items.map(item => (stockCodeSet.has(item.stockCode) ? { ...item, sectorId } : item)) }
      : old,
  )
  if (!deferInvalidation) invalidateMineTaxonomy(queryClient, market)
}

export function useAssignStockGroup(market: ClassificationMarket) {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: '종목의 그룹을 바꾸지 못했습니다.' },
    mutationFn: ({ stockCode, sectorId }: { stockCode: string; sectorId: number | null }) =>
      assignStockGroup(stockCode, sectorId, market),
    onSuccess: (_data, { stockCode, sectorId }) => patchStockGroupId(queryClient, [stockCode], sectorId, market),
  })
}

export function useBulkAssignStockGroup(options: { skipGlobalError?: boolean; deferInvalidation?: boolean; market: ClassificationMarket }) {
  const queryClient = useQueryClient()
  const market = options.market
  return useMutation({
    meta: { failure: '종목의 그룹을 바꾸지 못했습니다.', skipGlobalError: options?.skipGlobalError },
    mutationFn: ({ stockCodes, sectorId }: { stockCodes: string[]; sectorId: number | null }) =>
      bulkAssignStockGroup(stockCodes, sectorId, market),
    onSuccess: (data, { stockCodes, sectorId }) => {
      const failed = new Set(data.failedStockCodes)
      patchStockGroupId(queryClient, stockCodes.filter(code => !failed.has(code)), sectorId, market, options?.deferInvalidation)
    },
    // 응답을 못 받은 요청도 서버에는 적용됐을 수 있으므로 실제 값을 다시 받는다.
    onError: () => {
      if (!options?.deferInvalidation) return queryClient.invalidateQueries({ queryKey: market === 'KOREA' ? mineKeys.stockGroups() : mineKeys.stockAssignments(market) })
    },
  })
}

export function useUpdateStockAlias() {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: '종목 약칭을 바꾸지 못했습니다.' },
    mutationFn: ({ stockCode, alias }: { stockCode: string; alias: string | null }) =>
      updateStockAlias(stockCode, alias),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: mineKeys.stockGroups() }),
  })
}

// 종목마다 배정된 업종 번호 — 일본·미국 내 기준 표가 쓴다.
export function useStockAssignments(market: ClassificationMarket, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: mineKeys.stockAssignments(market),
    queryFn: () => getStockAssignments(market),
    enabled: options?.enabled ?? true,
    ...STATIC_REFERENCE_CACHE,
  })
}

export function useStockGroups(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: mineKeys.stockGroups(),
    queryFn: getStockGroups,
    enabled: options?.enabled ?? true,
    ...STATIC_REFERENCE_CACHE,
  })
}
