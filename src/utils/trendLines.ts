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

// 최근 거래일 보기의 거래일 수.
export const RECENT_DAY_COUNT = 20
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
