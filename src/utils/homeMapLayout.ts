import { hierarchy, treemap, treemapSquarify } from 'd3-hierarchy'
import { groupByTag } from './groupTags.ts'

interface MapNode<T> { group?: T; children?: MapNode<T>[] }

export interface HomeMapBox<T> {
  group: T
  x: number
  y: number
  width: number
  height: number
}

// 박스를 되도록 정사각형으로 놓는다. 기본 비율은 좁고 긴 박스가 생겨 좁은 창에서 이름이 더 많이 사라진다.
const SQUARE_TILE = treemapSquarify.ratio(1)

// HOME 국가 칸의 작은 지도 배치. MAP처럼 큰 그룹이 왼쪽 위에 오고 박스를 정사각형에 가깝게 놓는다. 그룹 이름 띠와 종목이 없어 면적 보정은 필요 없다.
// 링크가 같은 그룹은 MAP처럼 보이지 않는 칸 하나로 묶어 모은다(2027-01-02 사용자 결정).
// 박스끼리는 붙여 놓고, 그룹 사이의 틈은 그릴 때 박스 안쪽으로 들인다(확대해도 틈이 넓어지지 않게).
export function homeMapLayout<T extends { boxSize: number; link?: number | null }>(groups: readonly T[], width: number, height: number): HomeMapBox<T>[] {
  const visible = groups.filter(group => group.boxSize > 0)
  if (width <= 0 || height <= 0 || visible.length === 0) return []
  const root = hierarchy<MapNode<T>>({ children: linkedNodes(visible) })
    .sum(node => node.group?.boxSize ?? 0)
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
  const laidOut = treemap<MapNode<T>>().size([width, height]).tile(SQUARE_TILE).round(true)(root)
  return laidOut.leaves().flatMap(({ data, x0, y0, x1, y1 }) => (data.group ? [{ group: data.group, x: x0, y: y0, width: x1 - x0, height: y1 - y0 }] : []))
}

function linkedNodes<T extends { link?: number | null }>(groups: readonly T[]): MapNode<T>[] {
  const linkById = new Map(groups.flatMap(({ link }, index) => (link === null || link === undefined ? [] : [[index, link] as const])))
  return groupByTag(groups.map((group, groupId) => ({ groupId, group })), linkById)
    .map(members => (members.length === 1 ? { group: members[0].group } : { children: members.map(({ group }) => ({ group })) }))
}

const MIN_LABEL_PX = 10
const BASE_LABEL_PX = 13
const MAX_LABEL_PX = 15

// 그룹 이름과 등락률 두 줄의 글자 크기(화면 px). 처음에는 13px, 확대하면 15px까지 커진다. 들어가지 않으면 null이다.
// 12px 이상은 양옆을 넉넉히 비우고, 10·11px은 이름이 사라지지 않게 좁게 둔다(2027-01-02 사용자 결정).
export function homeMapLabelPx(widthAt: (size: number) => number, width: number, height: number, zoom: number): number | null {
  const largest = Math.min(MAX_LABEL_PX, Math.floor(BASE_LABEL_PX + (zoom - 1) * 2))
  for (let size = largest; size >= MIN_LABEL_PX; size -= 1) {
    const isRoomy = size > 11
    if (widthAt(size) + (isRoomy ? 16 : 8) < width && size * 2.5 + (isRoomy ? 8 : 4) < height) return size
  }
  return null
}
