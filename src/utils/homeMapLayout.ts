import { hierarchy, treemap, treemapSquarify } from 'd3-hierarchy'

export interface HomeMapBox<T> {
  group: T
  x: number
  y: number
  width: number
  height: number
}

// HOME 국가 칸의 작은 지도 배치. MAP처럼 큰 그룹이 왼쪽 위에 오고 박스를 정사각형에 가깝게 놓는다. 그룹 이름 띠와 종목이 없어 면적 보정은 필요 없다.
export function homeMapLayout<T extends { marketValue: number }>(groups: readonly T[], width: number, height: number): HomeMapBox<T>[] {
  const visible = groups.filter(group => group.marketValue > 0)
  if (width <= 0 || height <= 0 || visible.length === 0) return []
  const root = hierarchy<{ group?: T; children?: { group: T }[] }>({ children: visible.map(group => ({ group })) })
    .sum(node => node.group?.marketValue ?? 0)
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
  const laidOut = treemap<{ group?: T; children?: { group: T }[] }>().size([width, height]).tile(treemapSquarify).paddingInner(1).round(true)(root)
  return laidOut.leaves().flatMap(({ data, x0, y0, x1, y1 }) => (data.group ? [{ group: data.group, x: x0, y: y0, width: x1 - x0, height: y1 - y0 }] : []))
}
