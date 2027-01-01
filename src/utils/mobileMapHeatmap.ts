import type { FilteredHeatmapGroupNode } from '@/hooks/useFilteredHeatmap'
import type { DisplayGroup } from '@/hooks/useHeatmapLayout'

export function toDisplayGroup(node: FilteredHeatmapGroupNode): DisplayGroup {
  return {
    groupId: node.groupId,
    groupName: node.groupName,
    totalMarketValue: node.totalMarketValue,
    weightedAvgChangeRate: node.weightedAvgChangeRate,
    simpleAvgChangeRate: node.simpleAvgChangeRate,
    items: node.items,
    children: node.children.map(toDisplayGroup),
  }
}
