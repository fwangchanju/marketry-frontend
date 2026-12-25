import type { HeatmapSectorNode } from '@/types/api'
import type { FlowSeries } from '@/utils/dayFlow'

// PC GRAPH 선 그래프의 자세히 칸(고른 그룹의 큰 선 그래프)의 계산. 그리기는 FlowCompareChart와 GraphDetail이 한다.

// 고른 그룹에서 하위 그룹으로 들어간 길. 자료를 새로 받아 사라진 그룹이 있으면 남은 데까지만 간다. 첫 항목은 늘 고른 그룹이다.
export function detailNodes(root: HeatmapSectorNode, path: readonly number[]): HeatmapSectorNode[] {
  const nodes = [root]
  for (const id of path) {
    const next = nodes[nodes.length - 1].children.find(child => child.sectorId === id)
    if (!next) break
    nodes.push(next)
  }
  return nodes
}

// 하위 그룹 목록을 보일 그룹까지의 길. 맨 아래 그룹으로 들어가면 목록을 비우지 않고 한 단계 위의 목록(같은 단계 그룹들)을 그대로 둔다.
export function subgroupListPath(nodes: readonly HeatmapSectorNode[], hasChildren: (node: HeatmapSectorNode) => boolean): HeatmapSectorNode[] {
  return nodes.length > 1 && !hasChildren(nodes[nodes.length - 1]) ? nodes.slice(0, -1) : [...nodes]
}

const TICK_STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50]
const MAX_TICKS = 6

// 여러 선이 함께 들어가는 등락률 범위와 가로 눈금. 전일 종가(0%)는 늘 범위 안에 있고 점선으로 따로 그려 눈금에서 뺀다.
export function flowScale(seriesList: readonly FlowSeries[]): { low: number; high: number; ticks: number[] } {
  const values = seriesList.flatMap(series => series.filter(value => value !== null))
  const top = Math.max(0, ...values)
  const bottom = Math.min(0, ...values)
  const pad = (top - bottom || 1) * 0.06
  const low = bottom - pad
  const high = top + pad
  const step = TICK_STEPS.find(candidate => (high - low) / candidate <= MAX_TICKS) ?? 100
  const ticks: number[] = []
  for (let index = Math.ceil(low / step); index * step <= high; index += 1) if (index !== 0) ticks.push(Number((index * step).toFixed(1)))
  return { low, high, ticks }
}

// 그 시각까지의 마지막 값. 지수처럼 먼저 끝난 선은 끝값에 머문다.
export function lastPointAt(series: FlowSeries, slot: number): { slot: number; value: number } | null {
  for (let index = Math.min(slot, series.length - 1); index >= 0; index -= 1) {
    const value = series[index]
    if (value !== null) return { slot: index, value }
  }
  return null
}

// 선 끝 이름표가 서로 겹치지 않게 세로 자리를 벌린다. 받은 순서대로 돌려준다.
export function spreadLabels(wanted: readonly number[], gap: number, min: number, max: number): number[] {
  const order = wanted.map((_, index) => index).sort((a, b) => wanted[a] - wanted[b])
  const placed = [...wanted]
  let floor = min
  for (const index of order) {
    placed[index] = Math.max(wanted[index], floor)
    floor = placed[index] + gap
  }
  let ceiling = max
  for (const index of [...order].reverse()) {
    placed[index] = Math.min(placed[index], ceiling)
    ceiling = placed[index] - gap
  }
  return placed
}

// 가로축에 적을 시각. 첫 시각과 정각만 쓰고, 글자가 겹치면 뒤의 것을 뺀다. 아직 오지 않은 시각은 이름이 없어 비어 있다.
export function timeTicks(labels: readonly string[], xOf: (slot: number) => number, minGap: number, maxX: number): number[] {
  const ticks: number[] = []
  labels.forEach((label, slot) => {
    if (slot !== 0 && !label.endsWith(':00')) return
    if (ticks.length > 0 && xOf(slot) - xOf(ticks[ticks.length - 1]) < minGap) return
    if (slot !== 0 && xOf(slot) > maxX) return
    ticks.push(slot)
  })
  return ticks
}

export interface FlowSlotStore {
  subscribe: (listener: () => void) => () => void
  get: () => number | null
  set: (slot: number | null) => void
}

// 점선을 세운 칸을 큰 그래프에만 알린다. 마우스를 움직일 때 줄 전체를 다시 그리지 않는다.
export function createFlowSlotStore(): FlowSlotStore {
  const listeners = new Set<() => void>()
  let current: number | null = null
  return {
    subscribe: listener => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    get: () => current,
    set: slot => {
      if (slot === current) return
      current = slot
      listeners.forEach(listener => listener())
    },
  }
}
