import type { HeatmapItem } from '@/types/api'

// 하루 동안 저장한 종목별 등락률. rates의 각 목록은 times와 순서·길이가 같고, 저장된 값이 없는 시각은 null이다.
export interface DayFlow {
  times: string[]
  changeRates: Record<string, (number | null)[]>
}

export type FlowSeries = (number | null)[]

// 서버가 준 시각 중 화면에 그릴 시각(하루 재생과 같은 정규장 시각)만 그 순서대로 고른다. 저장되지 않은 시각은 비워 둔다.
export function alignDayFlow(flow: DayFlow, times: readonly string[]): DayFlow {
  const indexByTime = new Map(flow.times.map((time, index) => [time.slice(0, 16), index]))
  const picks = times.map(time => indexByTime.get(time.slice(0, 16)))
  return {
    times: [...times],
    changeRates: Object.fromEntries(
      Object.entries(flow.changeRates).map(([code, rates]) => [code, picks.map(pick => (pick === undefined ? null : rates[pick] ?? null))]),
    ),
  }
}

// 그룹 하나의 하루 등락률. 막대와 같은 규칙(전일 시가총액 가중 또는 단순 평균)으로 시각마다 계산하고, 그 시각에 값이 있는 종목만 넣는다.
export function groupFlow(items: readonly Pick<HeatmapItem, 'stockCode' | 'totalMarketValue'>[], flow: DayFlow, useSimpleAverage: boolean): FlowSeries {
  const sums = new Array<number>(flow.times.length).fill(0)
  const weights = new Array<number>(flow.times.length).fill(0)
  for (const item of items) {
    const rates = flow.changeRates[item.stockCode]
    if (!rates) continue
    const weight = useSimpleAverage ? 1 : item.totalMarketValue
    rates.forEach((rate, index) => {
      if (rate === null) return
      sums[index] += rate * weight
      weights[index] += weight
    })
  }
  return sums.map((sum, index) => (weights[index] > 0 ? sum / weights[index] : null))
}

export interface FlowShape {
  // 0~100 좌표의 선과, 전일 종가 선까지 채운 면.
  line: string
  area: string
  zeroY: number
  end: { x: number; y: number }
}

// 하루 흐름을 0~100 좌표의 그림으로 바꾼다. 전일 종가(0%)는 늘 범위 안에 넣는다. slotCount는 하루 전체 칸 수라 장중에는 선이 지금 시각까지만 나온다.
export function flowShape(series: FlowSeries, slotCount: number): FlowShape | null {
  const points = series.flatMap((value, index) => (value === null ? [] : [{ index, value }]))
  if (points.length < 2) return null
  const top = Math.max(0, ...points.map(point => point.value))
  const bottom = Math.min(0, ...points.map(point => point.value))
  const span = top - bottom || 1
  const lastSlot = Math.max(slotCount, series.length) - 1
  const round = (value: number) => Math.round(value * 100) / 100
  const yOf = (value: number) => round(((top - value) / span) * 100)
  const placed = points.map(point => ({ x: round((point.index / lastSlot) * 100), y: yOf(point.value) }))
  const line = placed.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`).join('')
  const end = placed[placed.length - 1]
  const zeroY = yOf(0)
  return { line, area: `${line}L${end.x} ${zeroY}L${placed[0].x} ${zeroY}Z`, zeroY, end }
}
