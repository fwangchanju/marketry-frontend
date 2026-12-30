import type { RateDirection } from './leadingGroups.ts'
import type { FlowSeries } from './dayFlow.ts'
import { isProtectedSectorName } from './protectedSector.ts'

interface LeaderStock {
  stockCode: string
  stockName: string
  changeRate: number | null
}

interface LeaderCell<T> {
  name: string
  value: number
  series?: FlowSeries
  stocks: readonly T[]
}

export interface LeaderGroup<T> {
  name: string
  value: number
  series?: FlowSeries
  stocks: { stock: T; value: number }[]
}

// 국가마다 보일 그룹 수와 그룹마다 보일 종목 수.
export const LEADER_GROUP_COUNT = 5
export const LEADER_STOCK_COUNT = 3

// 화면에 0.0%로 적히는 값은 오른 것도 내린 것도 아니다.
const shown = (value: number) => Math.round(Math.abs(value) * 10) * Math.sign(value)

// 한 국가에서 가장 많이 오른(내린) 그룹과, 그 안에서 가장 많이 오른(내린) 종목. 업종이 아닌 그룹(미분류·신규 상장 등)은 뺀다.
export function countryLeaders<T extends LeaderStock>(cells: readonly LeaderCell<T>[], direction: RateDirection): LeaderGroup<T>[] {
  const sign = direction === 'up' ? 1 : -1
  const pick = <V extends { value: number }>(items: V[], count: number) => items.filter(item => shown(item.value) * sign > 0).sort((a, b) => (b.value - a.value) * sign).slice(0, count)
  return pick(cells.filter(cell => !isProtectedSectorName(cell.name)), LEADER_GROUP_COUNT).map(({ name, value, series, stocks }) => ({
    name,
    value,
    series,
    stocks: pick(stocks.flatMap(stock => (stock.changeRate === null ? [] : [{ stock, value: stock.changeRate }])), LEADER_STOCK_COUNT),
  }))
}

// 한 국가의 막대가 꽉 차는 값. 보이는 그룹과 종목 중 가장 큰 등락폭이고, 조금 움직인 날에 막대가 과장되지 않게 1보다 작아지지 않는다.
export const leaderBarMax = (groups: readonly LeaderGroup<unknown>[]) => Math.max(1, ...groups.flatMap(group => [group.value, ...group.stocks.map(item => item.value)]).map(Math.abs))
