import type { HeatmapSectorNode } from '../types/api.ts'
import type { MarketValueExclusions } from './marketValueTier.ts'
import { isProtectedSectorName } from './protectedSector.ts'
import { computeSectorAverage } from './sectorAverage.ts'
import { collectAtDepth } from './sectorDepth.ts'

export interface GroupRate {
  name: string
  value: number
}

// CALENDAR 한 칸에 적는 그룹 수.
const LEADING_GROUP_COUNT = 3

// 하루의 그룹을 등락률이 높은 순서로 놓는다. depth는 1 대분류·2 중분류·3 소분류이고, 하위 그룹이 없는 그룹은 그 그룹이 그대로 남는다. 제외한 그룹·시가총액 범위·평균 방식은 그 국가의 GRAPH와 같은 값을 받는다.
// 미분류·신규 상장·신규 편입·거래 정지는 업종이 아니라 뺀다. 지난 해에는 지금 없는 종목이 미분류로 모여 상위에 오르기도 한다.
export function groupRates(tree: HeatmapSectorNode[], excludedIds: ReadonlySet<number>, excludedTiers: MarketValueExclusions, useSimpleAverage: boolean, depth = 1): GroupRate[] {
  return collectAtDepth(tree.filter(node => !isProtectedSectorName(node.sectorName)), depth, excludedIds as Set<number>, excludedTiers)
    .flatMap(({ node }): GroupRate[] => {
      if (isProtectedSectorName(node.sectorName)) return []
      const average = computeSectorAverage(node, excludedTiers)
      const value = useSimpleAverage ? average.simpleAvg : average.weightedAvg
      return value === null ? [] : [{ name: node.sectorName, value }]
    })
    .sort((a, b) => b.value - a.value)
}

// 대·중·소분류를 한 번에 계산한다. 하루치 시세에 세 단계가 모두 들어 있어 단계를 바꿀 때 다시 받지 않는다.
export function groupRatesByDepth(tree: HeatmapSectorNode[], excludedIds: ReadonlySet<number>, excludedTiers: MarketValueExclusions, useSimpleAverage: boolean): GroupRate[][] {
  return [1, 2, 3].map(depth => groupRates(tree, excludedIds, excludedTiers, useSimpleAverage, depth))
}

export type RateDirection = 'up' | 'down'

// 높은 순서로 놓인 그룹에서 한 칸에 적을 그룹. 하락은 가장 많이 내린 그룹이 맨 앞이다.
export function leadingGroups(rates: readonly GroupRate[], direction: RateDirection): GroupRate[] {
  return (direction === 'up' ? [...rates] : [...rates].reverse()).slice(0, LEADING_GROUP_COUNT)
}

// 주마다 한 줄인 날짜 칸. 일곱 칸이면 일~토, 다섯 칸이면 월~금이다. 그 달이 아닌 칸은 null이고, 날짜가 하나도 없는 주는 뺀다.
export function calendarRows(month: string, columns: 5 | 7): (string | null)[][] {
  const [year, monthNumber] = month.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const rows: (string | null)[][] = []
  for (let day = 1; day <= lastDay; day++) {
    const weekday = new Date(Date.UTC(year, monthNumber - 1, day)).getUTCDay()
    const column = columns === 7 ? weekday : weekday - 1
    if (column < 0 || column >= columns) continue
    if (rows.length === 0 || column === 0) rows.push(Array.from({ length: columns }, () => null))
    rows[rows.length - 1][column] = `${month}-${String(day).padStart(2, '0')}`
  }
  return rows
}
