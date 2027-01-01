import { useMemo } from 'react'
import type { GroupItem } from '@/types/api'
import type { Classification, GroupInfo } from '@/types/group'
import type { GroupStats } from '@/utils/groupOrder'

export const SNAPSHOT_MAX_DEPTH = 2

export function namePath(groups: readonly GroupInfo[], target: GroupInfo): string[] {
  const path: string[] = []
  for (let current: GroupInfo | undefined = target; current; current = groups.find(item => item.id === current?.parentId)) path.unshift(current.name)
  return path
}

export function toGroupItems(groups: readonly GroupInfo[]): GroupItem[] {
  return groups.map(group => ({ ...group, depth: Math.min(namePath(groups, group).length - 1, SNAPSHOT_MAX_DEPTH) }))
}

// 이 업종(하위 포함)에 든 종목.
export function stocksUnder(path: readonly string[], stockCodes: readonly string[], classifications: Record<string, Classification> | undefined): string[] {
  return stockCodes.filter(code => {
    const value = classifications?.[code]
    const names = [value?.sector, value?.industry, value?.subIndustry]
    return path.every((name, index) => names[index] === name)
  })
}

export function buildSnapshotGroupStats(groups: readonly GroupItem[], stockCodes: readonly string[], classifications: Record<string, Classification> | undefined, quotes: readonly { stockCode: string; totalMarketValue: number }[] | undefined): GroupStats {
  const marketValueByCode = new Map((quotes ?? []).map(quote => [quote.stockCode, quote.totalMarketValue]))
  return new Map(groups.map(group => {
    const codes = stocksUnder(namePath(groups, group), stockCodes, classifications)
    return [group.id, { marketValue: codes.reduce((sum, code) => sum + (marketValueByCode.get(code) ?? 0), 0), stockCount: codes.length }]
  }))
}

// 업종 목록과 업종별 시가총액 합·종목 수.
export function useSnapshotGroups(groupInfos: readonly GroupInfo[] | undefined, stockCodes: readonly string[], classifications: Parameters<typeof buildSnapshotGroupStats>[2], quotes: Parameters<typeof buildSnapshotGroupStats>[3]) {
  const groups = useMemo(() => toGroupItems(groupInfos ?? []), [groupInfos])
  const groupStats = useMemo(() => buildSnapshotGroupStats(groups, stockCodes, classifications, quotes), [groups, stockCodes, classifications, quotes])
  return { groups, groupStats }
}
