import type { FlowSeries } from '@/utils/dayFlow'
import type { HeatmapItem } from '@/types/api'
import type { MarketId } from '@/markets/marketContract'

// COMPARE 표의 한 칸.
export interface CompareCell {
  name: string
  value: number
  series?: FlowSeries
  // 등락률에 들어간 종목(시가총액 범위 안). COUNTRY가 쓴다.
  stocks: readonly HeatmapItem[]
}

export interface CompareRow {
  name: string
  cells: Partial<Record<MarketId, CompareCell>>
}

// 그룹 이름이 똑같은 것끼리만 한 줄로 묶는다. 특정 국가·그룹의 예외는 두지 않는다(2026-12-24 사용자 결정). 두 국가 이상에 있는 그룹이 먼저, 한 국가에만 있는 그룹은 아래이고, 그 안에서 고른 국가의 등락률이 높은 순서다.
export function buildCompareRows(groups: Partial<Record<MarketId, readonly CompareCell[]>>, sortBy: MarketId): CompareRow[] {
  const rows = new Map<string, CompareRow>()
  for (const [id, cells] of Object.entries(groups) as [MarketId, readonly CompareCell[]][]) {
    for (const cell of cells) {
      const row = rows.get(cell.name) ?? { name: cell.name, cells: {} }
      row.cells[id] = cell
      rows.set(cell.name, row)
    }
  }
  const countOf = (row: CompareRow) => Object.keys(row.cells).length
  const valueOf = (row: CompareRow) => row.cells[sortBy]?.value ?? -Infinity
  const compareValue = (a: number, b: number) => (a === b ? 0 : b - a)
  return [...rows.values()].sort((a, b) => Number(countOf(b) > 1) - Number(countOf(a) > 1) || compareValue(valueOf(a), valueOf(b)) || countOf(b) - countOf(a) || a.name.localeCompare(b.name, 'ko'))
}
