import type { HeatmapGroupNode } from '@/types/api'

export function groupPathKey(parentPath: string, sectorName: string): string {
  return parentPath ? `${parentPath}>${sectorName}` : sectorName
}

export function indexGroupsByPath(nodes: HeatmapGroupNode[]): Map<string, HeatmapGroupNode> {
  const byPath = new Map<string, HeatmapGroupNode>()
  const visit = (groups: HeatmapGroupNode[], parentPath = '') => {
    for (const group of groups) {
      const path = groupPathKey(parentPath, group.sectorName)
      byPath.set(path, group)
      visit(group.children, path)
    }
  }
  visit(nodes)
  return byPath
}
