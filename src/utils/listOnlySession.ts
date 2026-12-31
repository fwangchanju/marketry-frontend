import type { ChangeRateChoice } from '@/api/heatmap'

// 하루 선이 없거나(프리마켓) 선과 등락률 기준이 다른(애프터마켓 별도 — 당일 종가 대비) 세션. PC MAP의 우클릭 창이 이때는 선 없이 목록만 보인다(2026-12-31 사용자 결정).
export type ListOnlySession = '프리마켓' | '애프터마켓 별도'

export function listOnlySessionOf({ isPremarket, choice, isPast, isReplaying }: { isPremarket: boolean; choice: ChangeRateChoice; isPast: boolean; isReplaying: boolean }): ListOnlySession | null {
  if (isPast || isReplaying) return null
  if (choice === 'afterHours') return '애프터마켓 별도'
  return isPremarket ? '프리마켓' : null
}
