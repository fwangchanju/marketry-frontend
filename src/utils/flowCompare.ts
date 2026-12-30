import type { FlowSeries } from '@/utils/dayFlow'

// PC GRAPH 선 그래프의 자세히 칸(고른 그룹의 큰 선 그래프)의 계산. 그리기는 FlowCompareChart와 GraphDetail이 한다.

const TICK_STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50]
const MAX_TICKS = 6

// 세로축에 적을 등락률. 0%는 점선으로 따로 그려 뺀다.
export function rateTicks(low: number, high: number): number[] {
  const step = TICK_STEPS.find(candidate => (high - low) / candidate <= MAX_TICKS) ?? 100
  const ticks: number[] = []
  for (let index = Math.ceil(low / step); index * step <= high; index += 1) if (index !== 0) ticks.push(Number((index * step).toFixed(1)))
  return ticks
}

// 여러 선이 함께 들어가는 등락률 범위와 가로 눈금. 전일 종가(0%)는 늘 범위 안에 있고 점선으로 따로 그려 눈금에서 뺀다.
export function flowScale(seriesList: readonly FlowSeries[]): { low: number; high: number; ticks: number[] } {
  const values = seriesList.flatMap(series => series.filter(value => value !== null))
  const top = Math.max(0, ...values)
  const bottom = Math.min(0, ...values)
  const pad = (top - bottom || 1) * 0.06
  const low = bottom - pad
  const high = top + pad
  return { low, high, ticks: rateTicks(low, high) }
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
  // 자료가 한 칸 빠진 시간(한국 15:35)은 폭이 조금 좁다. 그 시각만 빠져 보이지 않게, 몇 시간마다 적을지를 보통 한 시간 폭으로 정한다.
  const hours = labels.flatMap((label, slot) => (label.endsWith(':00') ? [slot] : []))
  const hourWidth = Math.max(0, ...hours.slice(1).map((slot, index) => xOf(slot) - xOf(hours[index])))
  const hourGap = hourWidth > 0 ? (Math.ceil(minGap / hourWidth) - 0.5) * hourWidth : minGap
  labels.forEach((label, slot) => {
    if (slot !== 0 && !label.endsWith(':00')) return
    if (ticks.length > 0 && xOf(slot) - xOf(ticks[ticks.length - 1]) < (ticks.length === 1 ? minGap : hourGap)) return
    if (slot !== 0 && xOf(slot) > maxX) return
    ticks.push(slot)
  })
  // 마감 시각(한국 20:00)은 늘 적는다. 자리가 좁으면 바로 앞의 시각을 뺀다.
  const last = labels.length - 1
  if (last > 0 && labels[last].endsWith(':00') && Math.abs(xOf(last) - maxX) < 1 && ticks[ticks.length - 1] !== last) {
    if (ticks.length > 1) ticks.pop()
    ticks.push(last)
  }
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

const ROW_MIN = 26
const ROW_MAX = 46
// PC GRAPH의 줄 간격을 정하는 줄 수. 국가마다 줄 수가 달라도 구분선의 자리가 같도록 그 단계에서 가장 많은 줄 수에 맞춘다(2026-12-30 사용자 결정).
// 대분류는 한국·대만의 18줄(지수 포함), 중분류·소분류는 상위 10 + 생략 줄 + 하위 10 + 한국 지수 두 줄이다.
export const graphBaseRows = (depth: number) => depth === 1 ? 18 : 23

// 목록이 창 아래까지 빈틈없이 차는 줄 수와 줄 높이. 그룹 수에 맞춘 높이가 한도에 걸리면 줄이 딱 떨어지지 않아 아래가 비므로 남는 높이를 줄에 나눈다.
// 줄이 가장 높을 때는 한 줄을 더 넣어 조금 낮추고, 가장 낮을 때는 줄 수를 그대로 두고 조금 높인다.
export function fillRows(height: number, rowCount: number): { rowHeight: number; rows: number } {
  const wanted = Math.min(ROW_MAX, Math.max(ROW_MIN, height / Math.max(1, rowCount)))
  const count = height / wanted
  const rows = Math.max(5, wanted === ROW_MAX ? Math.ceil(count - 0.01) : Math.floor(count + 0.01))
  return { rowHeight: height > 0 ? height / rows : ROW_MIN, rows }
}
