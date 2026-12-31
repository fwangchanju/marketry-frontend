// 지도의 브라우저 기록 칸들이 가리키는 분류 깊이를 아래 칸부터 적은 목록. 마지막이 지금 칸이다(전체에서 중분류로 바로 들어가면 [0, 2]).
export type MapHistoryTrail = readonly number[]

interface MapHistoryPlan {
  // 새 칸을 하나 쌓는다.
  push: boolean
  // 뒤로 걷을 칸 수.
  back: number
  // 걷은 뒤 남은 칸이 지금 깊이를 가리키게 고쳐 적는다.
  rewrite: boolean
  trail: MapHistoryTrail
}

// 깊이가 바뀐 뒤 기록 칸을 어떻게 맞출지 정한다. 들어가면 한 번에 몇 단계를 내려가든 한 칸이다.
// 경로 줄로 올라오면 그보다 깊은 칸을 걷는다. 그 깊이의 칸이 없으면(전체 → 중분류 뒤 대분류를 누름) 깊은 칸 하나를 그 깊이로 고쳐 쓴다.
export function planMapHistory(trail: MapHistoryTrail, previousDepth: number, depth: number): MapHistoryPlan {
  const current = trail[trail.length - 1]
  if (depth > previousDepth && depth > current) return { push: true, back: 0, rewrite: false, trail: [...trail, depth] }
  const kept = trail.filter(item => item <= depth)
  const removed = trail.length - kept.length
  // 뒤로 가기로 올라왔으면 칸이 이미 걷혀 있다.
  if (depth >= previousDepth || removed === 0) return { push: false, back: 0, rewrite: false, trail }
  if (kept[kept.length - 1] === depth) return { push: false, back: removed, rewrite: false, trail: kept }
  return { push: false, back: removed - 1, rewrite: true, trail: [...kept, depth] }
}

// 기록 칸(history.state)에 적어 둔 분류 경로와 깊이 목록. 목록이 없는 칸은 지금 경로 하나만 있는 것으로 본다.
export function readMapHistory(state: unknown): { path: string[]; trail: MapHistoryTrail } {
  const { heatmapPath, heatmapTrail } = (state ?? {}) as { heatmapPath?: unknown; heatmapTrail?: unknown }
  const path = Array.isArray(heatmapPath) && heatmapPath.every(name => typeof name === 'string') ? heatmapPath : []
  const isTrail = Array.isArray(heatmapTrail) && heatmapTrail.every(item => typeof item === 'number') && heatmapTrail[heatmapTrail.length - 1] === path.length
  return { path, trail: isTrail ? heatmapTrail : [path.length] }
}
