import type { HeatmapSectorNode } from '@/types/api'
import type { ChartStock } from '@/utils/chartTreeLookup'
import { compareKoreanText } from './koreanSort.ts'

// CHART 설정창의 그룹 종목 목록 한 줄. 시가총액은 보이는 숫자라 현재가 기준이다.
export type GroupStock = ChartStock & { marketValue: number; changeRate: number }
export type GroupSortKey = 'name' | 'marketValue' | 'changeRate'
export type GroupSort = { key: GroupSortKey; direction: 'asc' | 'desc' }

// 경로(대분류부터)가 가리키는 분류와 그 아래 분류의 종목 전부. 경로가 없으면 빈 목록이다.
export function groupStocks(nodes: readonly HeatmapSectorNode[], path: readonly string[]): GroupStock[] {
  const stocks: GroupStock[] = []
  const collect = (node: HeatmapSectorNode, sectorPath: string[]) => {
    for (const item of node.items) stocks.push({ code: item.stockCode, name: item.stockName, sectorPath, marketValue: item.currentMarketValue ?? item.totalMarketValue, changeRate: item.changeRate })
    for (const child of node.children) collect(child, [...sectorPath, child.sectorName])
  }
  let level = nodes
  let target: HeatmapSectorNode | undefined
  for (const name of path) {
    target = level.find(node => node.sectorName === name)
    if (!target) return []
    level = target.children
  }
  if (target) collect(target, [...path])
  return stocks
}

// 값이 같으면 시가총액이 큰 종목이 먼저다.
export function sortGroupStocks(stocks: readonly GroupStock[], { key, direction }: GroupSort): GroupStock[] {
  const sign = direction === 'asc' ? 1 : -1
  return [...stocks].sort((a, b) => sign * (key === 'name' ? compareKoreanText(a.name, b.name) : a[key] - b[key]) || b.marketValue - a.marketValue)
}

// 머리글을 누른 뒤의 정렬 — 다른 칸이면 이름은 가나다순, 숫자는 큰 순으로 시작하고, 같은 칸이면 방향을 뒤집는다.
export function nextGroupSort(current: GroupSort, key: GroupSortKey): GroupSort {
  if (current.key === key) return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
  return { key, direction: key === 'name' ? 'asc' : 'desc' }
}
