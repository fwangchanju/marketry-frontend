import type { GroupItem } from '@/types/api'
import { compareKoreanText } from '@/utils/koreanSort'

// 그룹을 부모-자식 순서로 펼쳐서 검색 옵션으로 만든다 (자식은 들여쓰기 표시).
export function buildGroupOptions(groups: readonly GroupItem[]): GroupOption[] {
  const byParent = new Map<number | null, GroupItem[]>()
  for (const c of groups) {
    const list = byParent.get(c.parentId)
    if (list) list.push(c)
    else byParent.set(c.parentId, [c])
  }
  for (const list of byParent.values()) list.sort((a, b) => compareKoreanText(a.name, b.name))

  const options: GroupOption[] = []
  const walk = (parentId: number | null, depth: number) => {
    for (const c of byParent.get(parentId) ?? []) {
      options.push({
        id: c.id,
        parentId: c.parentId,
        name: c.name,
        label: `${'　'.repeat(depth)}${depth > 0 ? '- ' : ''}${c.name}`,
      })
      walk(c.id, depth + 1)
    }
  }
  walk(null, 0)
  return options
}

export interface GroupOption {
  id: number
  parentId: number | null
  name: string
  label: string
}

// 종목 응답엔 sectorId(실제 배정된 그룹, 뎁스 무관)만 있어서, 대분류/중분류/소분류 3칸에 어떻게
// 나눠 보여줄지는 이미 받아온 그룹 트리를 parentId로 거슬러 올라가며 프론트에서 직접 계산한다.
// 백엔드가 뎁스별 이름 필드를 따로 내려줄 필요가 없어서, 나중에 뎁스가 더 늘어나도 여기만 고치면 된다.
interface GroupChain {
  rootId: number | null
  rootName: string
  midId: number | null
  midName: string | null
  leafId: number | null
  leafName: string | null
}

export function resolveGroupChain(groupOptionsById: Map<number, GroupOption>, sectorId: number | null): GroupChain {
  const chain: GroupOption[] = []
  let current = sectorId == null ? undefined : groupOptionsById.get(sectorId)
  while (current) {
    chain.unshift(current)
    current = current.parentId != null ? groupOptionsById.get(current.parentId) : undefined
  }
  return {
    rootId: chain[0]?.id ?? null,
    rootName: chain[0]?.name ?? '-',
    midId: chain[1]?.id ?? null,
    midName: chain[1]?.name ?? null,
    leafId: chain[2]?.id ?? null,
    leafName: chain[2]?.name ?? null,
  }
}
