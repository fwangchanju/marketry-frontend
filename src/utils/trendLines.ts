import type { GroupRate } from './leadingGroups.ts'

export interface TrendDay {
  date: string
  groups: readonly GroupRate[]
  indexes: readonly { name: string; value: number | null }[]
}

export interface TrendLine {
  name: string
  // 대분류부터 이어진 이름. 색을 고를 때 쓴다.
  path: readonly string[]
  // 첫 값은 기준인 0이고, 그 뒤로 거래일마다 하나씩이다.
  values: number[]
  isIndex: boolean
}

// all: 모든 그룹(대분류), edge: 상위와 하위(중·소분류).
export type TrendGroupView = 'all' | 'edge'

// 중·소분류는 선이 너무 많아 누적 상위와 하위만 그린다(2026-12-30 사용자 결정).
const TOP_COUNT = 10
const BOTTOM_COUNT = 5

// 하루 등락률을 이어 붙인다. 하루라도 값이 없으면 누적이 틀리므로 null이다.
function accumulate(rates: readonly (number | null | undefined)[]): number[] | null {
  const values = [0]
  let growth = 1
  for (const rate of rates) {
    if (rate === null || rate === undefined) return null
    growth *= 1 + rate / 100
    values.push((growth - 1) * 100)
  }
  return values
}

const lastOf = (line: TrendLine) => line.values[line.values.length - 1]

// 날짜 순서로 받은 날들의 누적 선. 그룹은 누적이 높은 순서이고 지수는 뒤에 붙는다.
// extraNames는 보기에서 빠져도 함께 그릴 그룹이다(CALENDAR에서 온 그날 1·2·3위).
export function trendLines(days: readonly TrendDay[], view: TrendGroupView, extraNames: readonly string[] = []): { groups: TrendLine[]; indexes: TrendLine[] } {
  if (days.length === 0) return { groups: [], indexes: [] }
  const maps = days.map(day => new Map(day.groups.map(group => [group.name, group.value])))
  const all = days[days.length - 1].groups.flatMap(({ name, path }): TrendLine[] => {
    const values = accumulate(maps.map(map => map.get(name)))
    return values ? [{ name, path: path ?? [name], values, isIndex: false }] : []
  }).sort((a, b) => lastOf(b) - lastOf(a))
  const indexes = days[0].indexes.flatMap(({ name }): TrendLine[] => {
    const values = accumulate(days.map(day => day.indexes.find(index => index.name === name)?.value))
    return values ? [{ name, path: [name], values, isIndex: true }] : []
  })
  const isShown = ({ name }: TrendLine, rank: number) => view === 'all' || extraNames.includes(name) || rank < TOP_COUNT || rank >= all.length - BOTTOM_COUNT
  const groups = all.filter(isShown)
  return { groups, indexes }
}

export interface StockTotal {
  code: string
  name: string
  value: number
}

// 그룹 안 종목의 누적 등락률. 많이 오른 순서다. 종목은 마지막 날 그 그룹의 시가총액 범위 안에 있는 것이다.
// 달 중간에 범위를 넘나든 종목도 한 달치를 잇고, 하루라도 시세가 없는 종목(신규 상장·거래 정지)은 누적이 틀리므로 뺀다.
export function stockTotals(days: readonly TrendDay[], groupName: string): StockTotal[] {
  const groups = days.map(day => day.groups.find(group => group.name === groupName))
  const rates = groups.map(group => new Map(group?.stocks?.('all').map(item => [item.stockCode, item.changeRate])))
  return (groups[groups.length - 1]?.stocks?.('ranged') ?? []).flatMap(({ stockCode, stockName }): StockTotal[] => {
    const values = accumulate(rates.map(day => day.get(stockCode)))
    return values ? [{ code: stockCode, name: stockName, value: values[values.length - 1] }] : []
  }).sort((a, b) => b.value - a.value)
}
