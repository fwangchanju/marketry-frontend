import type { HeatmapSectorNode } from '@/types/api'
import { isMarketValueExcluded, type MarketValueExclusions } from './marketValueTier.ts'
import { isSuspendedSectorName } from './protectedSector.ts'

export const SUSPENDED_REASON = '거래 정지'
export const EXCLUDED_GROUP_REASON = '그룹 제외'
export const MARKET_VALUE_REASON = '시가총액 제외'
export const DIRECTION_REASON = '등락 방향 제외'
// 위 어느 것도 아닌 경우(시가총액 값이 없는 종목 등).
export const UNKNOWN_REASON = '지도에 없음'

// 거래 정지 종목까지 담은 트리(fullNodes)에서 지도 자료(mapNodes)에 없는 종목만 남긴다 — 그 종목들이 거래 정지로 빠진 종목이다.
// 거래 정지 그룹이 아니라 원래 그룹에 남아 있는 정지 종목도 있어서 그룹 이름만으로 고르지 않는다.
// 지도가 NXT 종목만 받는 시간대에는 NXT에 없는 종목도 빠지므로 거래 정지 그룹만 본다(isNxtOnly).
export function collectSuspendedNodes(fullNodes: readonly HeatmapSectorNode[], mapNodes: readonly HeatmapSectorNode[], isNxtOnly: boolean): HeatmapSectorNode[] {
  const mapCodes = new Set<string>()
  const addCodes = (node: HeatmapSectorNode) => {
    for (const item of node.items) mapCodes.add(item.stockCode)
    node.children.forEach(addCodes)
  }
  mapNodes.forEach(addCodes)
  const prune = (nodes: readonly HeatmapSectorNode[]): HeatmapSectorNode[] => nodes
    .map(node => ({ ...node, items: node.items.filter(item => !mapCodes.has(item.stockCode)), children: prune(node.children) }))
    .filter(node => node.items.length > 0 || node.children.length > 0)
  return prune(isNxtOnly ? fullNodes.filter(node => isSuspendedSectorName(node.sectorName)) : fullNodes)
}

// 지금 지도에 없는 종목마다 이유 하나(2026-12-16 사용자 결정). 지도를 거르는 순서(useFilteredHeatmap)와 같은 기준을 쓴다.
// 이유가 여럿이면 거래 정지 → 그룹 제외 → 시가총액 → 등락 방향 순서로 먼저 걸리는 것을 보여 준다.
export function collectHiddenReasons({ nodes, suspendedNodes, shownCodes, excludedSectorIds, exclusions, isDirectionFiltered }: {
  nodes: readonly HeatmapSectorNode[]
  suspendedNodes: readonly HeatmapSectorNode[]
  shownCodes: ReadonlySet<string>
  excludedSectorIds: ReadonlySet<number>
  exclusions: MarketValueExclusions
  isDirectionFiltered: boolean
}): Map<string, string> {
  const reasons = new Map<string, string>()
  const visit = (node: HeatmapSectorNode, isSuspended: boolean, isParentExcluded: boolean) => {
    const isExcluded = isParentExcluded || excludedSectorIds.has(node.sectorId)
    for (const item of node.items) {
      if (shownCodes.has(item.stockCode)) continue
      reasons.set(item.stockCode, isSuspended ? SUSPENDED_REASON
        : isExcluded ? EXCLUDED_GROUP_REASON
          : item.totalMarketValue <= 0 ? UNKNOWN_REASON
            : isMarketValueExcluded(item, exclusions) ? MARKET_VALUE_REASON
              : isDirectionFiltered ? DIRECTION_REASON : UNKNOWN_REASON)
    }
    for (const child of node.children) visit(child, isSuspended, isExcluded)
  }
  for (const node of nodes) visit(node, false, false)
  for (const node of suspendedNodes) visit(node, true, false)
  return reasons
}
