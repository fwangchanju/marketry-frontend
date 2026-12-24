import type { DisplayGroup } from '@/hooks/useHeatmapLayout'
import { computeSectorAverage } from './sectorAverage.ts'

// 하위 그룹에 들지 않고 바로 배정된 종목 묶음의 이름(MOBILE 그룹 지도와 같다). 실제 그룹이 아니라 번호는 겹치지 않는 값을 쓴다.
export const REST_GROUP_NAME = '나머지'
export const REST_GROUP_ID = -2

const NO_EXCLUSIONS = new Set<string>()

// MAP 그룹 보기 — 맨 안쪽 그룹을 한 칸으로 그린다. 하위 그룹과 종목이 섞인 그룹은 바로 든 종목을 '나머지' 한 칸으로 묶는다.
export function toGroupViewGroups(groups: DisplayGroup[]): DisplayGroup[] {
  return groups.map(group => {
    if (group.children.length === 0) return group
    const children = toGroupViewGroups(group.children)
    if (group.items.length === 0) return { ...group, children }
    const { weightedAvg, simpleAvg } = computeSectorAverage({ ...group, isExcluded: false, children: [] }, NO_EXCLUSIONS)
    const rest: DisplayGroup = {
      sectorId: REST_GROUP_ID,
      sectorName: REST_GROUP_NAME,
      totalMarketValue: group.items.reduce((sum, item) => sum + item.totalMarketValue, 0),
      weightedAvgChangeRate: weightedAvg,
      simpleAvgChangeRate: simpleAvg,
      items: group.items,
      children: [],
    }
    return { ...group, items: [], children: [...children, rest] }
  })
}
