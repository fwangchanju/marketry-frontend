import { EDGE_COUNT } from './rankChart.ts'

export type MobileRankEntry = { key: string; value: number; reference?: boolean; hiddenCount?: number }

// 기준 지수는 생략하지 않고 등락률 순서에 그대로 참여한다. 지수보다 강한 업종·약한 업종을 비교하기 위한 기준점이다.
// 업종이 PC GRAPH와 같은 개수(20개)를 넘으면 양쪽 끝만 남긴다.
export function mobileGraphRank<T extends MobileRankEntry>(entries: T[], edge = EDGE_COUNT): (T | MobileRankEntry)[] {
  const sorted = [...entries].sort((a, b) => b.value - a.value)
  const sectors = sorted.filter(item => !item.reference)
  if (sectors.length <= edge * 2) return sorted
  const top = sectors.slice(0, edge)
  const bottom = sectors.slice(-edge)
  const visible = sorted.filter(item => item.reference || top.includes(item) || bottom.includes(item))
  const split = visible.indexOf(top[top.length - 1]) + 1
  return [...visible.slice(0, split), { key: 'hidden-sectors', value: 0, hiddenCount: sectors.length - edge * 2 }, ...visible.slice(split)]
}
