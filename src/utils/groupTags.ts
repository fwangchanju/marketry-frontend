// 지도 태그 — 대분류에 색을 붙이면 같은 색끼리 지도에서 옆에 모인다(2026-12-10). 자리만 바꾸고 분류·등락률은 건드리지 않는다.
export type GroupTags = Readonly<Record<string, number>>

export const NO_GROUP_TAGS: GroupTags = {}

// 저장값은 이 배열의 순서(번호)다. 순서를 바꾸거나 중간을 지우지 않는다.
// 강조 색상(SettingsPanel의 STRONG_INDUSTRY_COLOR_OPTIONS)과 같은 계열·순서를 톤만 진하게 쓴다. 크림색 팝업에서 안 보이는 연회색·연노랑은 뺐다.
export const GROUP_TAG_COLORS = [
  { name: '분홍', color: '#e06488' },
  { name: '주황', color: '#e8862e' },
  { name: '연두', color: '#8fa823' },
  { name: '파랑', color: '#5f78e8' },
  { name: '보라', color: '#8a63cf' },
] as const

interface TaggableGroup {
  sectorId: number
  stableKey?: string | null
}

// MARKETRY를 다시 공개하면 업종 번호가 바뀌므로 고정 이름표를 먼저 쓰고, 없는 분류(내 기준·거래소)만 번호를 쓴다.
export function groupTagKey(group: TaggableGroup): string {
  return group.stableKey ?? `id:${group.sectorId}`
}

// 저장값 → 업종 번호별 태그. 지금 없는 업종과 모르는 번호는 무시한다.
export function groupTagsById(groups: readonly TaggableGroup[], tags: GroupTags): Map<number, number> {
  const result = new Map<number, number>()
  for (const group of groups) {
    const tag = tags[groupTagKey(group)]
    if (Number.isInteger(tag) && tag >= 0 && tag < GROUP_TAG_COLORS.length) result.set(group.sectorId, tag)
  }
  return result
}

// tag가 null이면 뗀다.
export function withGroupTag(tags: GroupTags, key: string, tag: number | null): GroupTags {
  const next: Record<string, number> = { ...tags }
  if (tag === null) delete next[key]
  else next[key] = tag
  return next
}

// 같은 태그가 둘 이상이면 하나로 모은다. 혼자인 태그와 태그 없는 업종은 그대로 한 칸이다.
export function groupByTag<T extends { sectorId: number }>(groups: readonly T[], tagById: ReadonlyMap<number, number> | undefined): T[][] {
  const result: T[][] = []
  const byTag = new Map<number, T[]>()
  for (const group of groups) {
    const tag = tagById?.get(group.sectorId)
    const cluster = tag === undefined ? undefined : byTag.get(tag)
    if (cluster) {
      cluster.push(group)
      continue
    }
    const created = [group]
    if (tag !== undefined) byTag.set(tag, created)
    result.push(created)
  }
  return result
}

// 받은 링크가 앞과 다를 때 새로 붙인 링크 번호(뗐으면 null). 같으면 undefined. 링크 팝업은 한 번에 그룹 하나만 바꾼다.
export function changedGroupTag(previous: ReadonlyMap<number, number> | undefined, next: ReadonlyMap<number, number> | undefined): number | null | undefined {
  if (!previous || !next) return undefined
  for (const [id, tag] of next) if (previous.get(id) !== tag) return tag
  for (const id of previous.keys()) if (!next.has(id)) return null
  return undefined
}

// 그룹명 앞 링크 아이콘의 색. 링크가 없으면 undefined.
export function groupLinkColor(tags: ReadonlyMap<number, number> | undefined, sectorId: number): string | undefined {
  const tag = tags?.get(sectorId)
  return tag === undefined ? undefined : GROUP_TAG_COLORS[tag]?.color
}
