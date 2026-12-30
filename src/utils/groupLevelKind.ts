import type { BadgeKind } from '@/components/KindBadge'

const LEVEL_KINDS: BadgeKind[] = ['대분류', '중분류', '소분류']

// 그룹 창과 순위 제목 앞 배지에 적는 단계 이름. depth는 1 대분류·2 중분류·3 소분류이고, 단계를 모르거나 더 깊으면 '그룹'이다.
export const groupLevelKind = (depth: number): BadgeKind => LEVEL_KINDS[depth - 1] ?? '그룹'
