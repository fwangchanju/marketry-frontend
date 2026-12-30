import type { HeatmapItem, HeatmapSectorNode } from '../types/api.ts'
import { isMarketValueExcluded, type MarketValueExclusions } from './marketValueTier.ts'
import { isProtectedSectorName } from './protectedSector.ts'
import { collectItems, computeSectorAverage } from './sectorAverage.ts'
import { collectAtDepth } from './sectorDepth.ts'

export interface GroupRate {
  name: string
  value: number
  // 대분류부터 이어진 이름(TREND가 선 색을 고를 때 쓴다).
  path?: readonly string[]
  // 그날 이 그룹의 종목. ranged는 등락률에 들어간 종목(시가총액 범위 안)이고 all은 전부다. TREND의 종목 창을 열 때만 부른다.
  stocks?: (scope: 'ranged' | 'all') => HeatmapItem[]
}

// CALENDAR 한 칸에 적는 그룹 수.
const LEADING_GROUP_COUNT = 3

// 하루의 그룹을 등락률이 높은 순서로 놓는다. depth는 1 대분류·2 중분류·3 소분류이고, 하위 그룹이 없는 그룹은 그 그룹이 그대로 남는다. 제외한 그룹·시가총액 범위·평균 방식은 그 국가의 GRAPH와 같은 값을 받는다.
// 미분류·신규 상장·신규 편입·거래 정지는 업종이 아니라 뺀다. 지난 해에는 지금 없는 종목이 미분류로 모여 상위에 오르기도 한다.
export function groupRates(tree: HeatmapSectorNode[], excludedIds: ReadonlySet<number>, excludedTiers: MarketValueExclusions, useSimpleAverage: boolean, depth = 1): GroupRate[] {
  return collectAtDepth(tree.filter(node => !isProtectedSectorName(node.sectorName)), depth, excludedIds as Set<number>, excludedTiers)
    .flatMap(({ node, pathKey }): GroupRate[] => {
      if (isProtectedSectorName(node.sectorName)) return []
      const average = computeSectorAverage(node, excludedTiers)
      const value = useSimpleAverage ? average.simpleAvg : average.weightedAvg
      return value === null ? [] : [{ name: node.sectorName, value, path: pathKey.split('>'), stocks: scope => collectItems(node).filter(item => scope === 'all' || !isMarketValueExcluded(item, excludedTiers)) }]
    })
    .sort((a, b) => b.value - a.value)
}

// 대·중·소분류를 한 번에 계산한다. 하루치 시세에 세 단계가 모두 들어 있어 단계를 바꿀 때 다시 받지 않는다.
export function groupRatesByDepth(tree: HeatmapSectorNode[], excludedIds: ReadonlySet<number>, excludedTiers: MarketValueExclusions, useSimpleAverage: boolean): GroupRate[][] {
  return [1, 2, 3].map(depth => groupRates(tree, excludedIds, excludedTiers, useSimpleAverage, depth))
}

// 등락률 계산에 쓰는 값과 종목 이름·가격(CALENDAR의 우클릭 창)만 남긴 하루치 지도. 한 달치를 들고 있어도 가볍고, 종목 구성을 바꿀 때 다시 받지 않는다.
export function ratesOnlyTree(nodes: readonly HeatmapSectorNode[]): HeatmapSectorNode[] {
  return nodes.map(node => ({
    ...node,
    children: ratesOnlyTree(node.children),
    items: node.items.map(({ stockCode, stockName, currentPrice, changeRate, totalMarketValue, marketValueTier }) => ({ stockCode, stockName, currentPrice, changeRate, totalMarketValue, marketValueTier }) as HeatmapItem),
  }))
}

export type RateDirection = 'up' | 'down'

export const isLeadingRank = (rank: number) => rank <= LEADING_GROUP_COUNT

// 높은 순서로 놓인 그룹에서 한 칸에 적을 그룹. 하락은 가장 많이 내린 그룹이 맨 앞이다.
export function leadingGroups(rates: readonly GroupRate[], direction: RateDirection): GroupRate[] {
  return (direction === 'up' ? [...rates] : [...rates].reverse()).slice(0, LEADING_GROUP_COUNT)
}

export interface MonthTotal extends GroupRate {
  // 그 달에 하루 3위 안에 든 날 수. 지수는 순위에 들지 않아 null이다.
  leadingDays: number | null
}

// 월간 누적 창에 적는 그룹 수.
const MONTH_TOTAL_COUNT = 10
const WEEKDAY_COUNT = 5

// 하루 등락률을 이어 붙인 그 달의 누적. 거래일마다 시세가 있는 그룹만 견준다. 상승은 오른 것만 많이 오른 순서, 하락은 내린 것만 많이 내린 순서다.
// 지수(indexDays)는 비교 기준이라 오르내림과 상관없이 늘 넣고, 그룹 열 개를 고른 뒤 제 순서에 끼운다(2026-12-30 사용자 결정).
export function monthTotals(days: readonly (readonly GroupRate[])[], direction: RateDirection, indexDays: readonly (readonly { name: string; value: number | null }[])[] = [], limit = MONTH_TOTAL_COUNT): MonthTotal[] {
  const totals = new Map<string, { growth: number; dayCount: number; leadingDays: number }>()
  for (const rates of days) {
    const leading = new Set(leadingGroups(rates, direction).map(group => group.name))
    for (const { name, value } of rates) {
      const total = totals.get(name) ?? { growth: 1, dayCount: 0, leadingDays: 0 }
      totals.set(name, { growth: total.growth * (1 + value / 100), dayCount: total.dayCount + 1, leadingDays: total.leadingDays + (leading.has(name) ? 1 : 0) })
    }
  }
  // 화면에 0.0%로 적히는 값은 오른 것도 내린 것도 아니다.
  const isShown = ({ value }: MonthTotal) => (direction === 'up' ? Math.round(value * 10) > 0 : Math.round(value * 10) < 0)
  const inOrder = (a: MonthTotal, b: MonthTotal) => (direction === 'up' ? b.value - a.value : a.value - b.value)
  const groups = [...totals]
    .filter(([, total]) => total.dayCount === days.length)
    .map(([name, { growth, leadingDays }]): MonthTotal => ({ name, value: (growth - 1) * 100, leadingDays }))
    .filter(isShown)
    .sort(inOrder)
    .slice(0, limit)
  // 하루라도 값이 없는 지수는 누적이 틀리므로 뺀다.
  const indexes = (indexDays[0] ?? []).flatMap(({ name }): MonthTotal[] => {
    const rates = indexDays.map(day => day.find(index => index.name === name)?.value ?? null)
    return rates.includes(null) ? [] : [{ name, value: (rates.reduce<number>((growth, rate) => growth * (1 + rate! / 100), 1) - 1) * 100, leadingDays: null }]
  })
  return [...groups, ...indexes].sort(inOrder)
}

export const monthTotalsTitle = (month: string) => `${Number(month.slice(5))}월 랭킹`

// 주마다 한 줄인 월~금 날짜 칸. 그 달이 아닌 칸은 null이고, 날짜가 하나도 없는 주는 뺀다.
export function calendarRows(month: string): (string | null)[][] {
  const [year, monthNumber] = month.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const rows: (string | null)[][] = []
  for (let day = 1; day <= lastDay; day++) {
    const weekday = new Date(Date.UTC(year, monthNumber - 1, day)).getUTCDay()
    const column = weekday - 1
    if (column < 0 || column >= WEEKDAY_COUNT) continue
    if (rows.length === 0 || column === 0) rows.push(Array.from({ length: WEEKDAY_COUNT }, () => null))
    rows[rows.length - 1][column] = `${month}-${String(day).padStart(2, '0')}`
  }
  return rows
}
