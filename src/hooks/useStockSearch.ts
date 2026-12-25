import { useMemo, useState, type KeyboardEvent, type RefObject } from 'react'
import type { HeatmapSectorNode } from '@/types/api'
import type { ChartStock } from '@/utils/chartTreeLookup'
import { withAdrLabel } from '@/utils/adrLabel'
import { createStockMatcher } from '@/utils/stockSearch'

// 검색어 없이 열기만 했을 때 보여 주는 종목 수 — 시가총액 상위(2026-12-09 사용자 요청).
const DEFAULT_ROWS = 30
// 검색어 길이 한도 — 종목 하나를 찾는 칸이라 쉼표로 여러 개를 잇지 않는다.
export const STOCK_SEARCH_QUERY_MAX_LENGTH = 30

export type StockSearchRow = ChartStock & { alias: string | null; marketValue: number; isAdr?: boolean }

function collectRows(nodes: readonly HeatmapSectorNode[], parents: string[] = [], rows: StockSearchRow[] = []): StockSearchRow[] {
  for (const node of nodes) {
    const path = [...parents, node.sectorName]
    for (const item of node.items) rows.push({ code: item.stockCode, name: item.stockName, alias: item.alias, sectorPath: path, marketValue: item.totalMarketValue, isAdr: item.isAdr })
    collectRows(node.children, path, rows)
  }
  return rows
}

// 종목 검색 목록 — MAP·CHART 검색 창이 쓴다. 이름·코드·약칭·분류 이름(초성도 된다)으로 찾고 시가총액 큰 순서로 돌려준다.
// listRef는 결과 줄(role="option")이 든 목록이다. 위·아래 키로 고른 줄이 보이게 스크롤한다.
export function useStockSearch(nodes: readonly HeatmapSectorNode[] | undefined, listRef: RefObject<HTMLElement | null>) {
  const [query, setQueryState] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  // 결과는 시가총액 큰 순서 — 'ㅎㄷ'처럼 짧게 쳐도 큰 종목이 먼저 나온다.
  const rows = useMemo(() => (nodes ? collectRows(nodes).sort((a, b) => b.marketValue - a.marketValue) : []), [nodes])
  const results = useMemo(() => {
    if (query.trim() === '') return rows.slice(0, DEFAULT_ROWS)
    // 분류 이름(대·중·소분류)으로도 찾는다 — '삼성 그룹'을 치면 그 그룹 종목이 모두 나온다(STOCK 표 검색과 같다).
    const matches = createStockMatcher<StockSearchRow>(query, row => ({ name: withAdrLabel(row.name, row.isAdr), code: row.code, alias: row.alias, labels: row.sectorPath }))
    return rows.filter(matches)
  }, [rows, query])

  const setQuery = (value: string) => {
    setQueryState(value)
    setActiveIndex(0)
  }
  const moveActive = (next: number) => {
    setActiveIndex(next)
    listRef.current?.querySelectorAll('[role="option"]')[next]?.scrollIntoView({ block: 'nearest' })
  }
  // 위·아래 키로 줄을 옮기고 Enter로 고른다.
  const handleListKeyDown = (event: KeyboardEvent, onSelect: (row: StockSearchRow) => void) => {
    if (results.length === 0) return
    if (event.key === 'ArrowDown') { event.preventDefault(); moveActive(Math.min(results.length - 1, activeIndex + 1)) }
    else if (event.key === 'ArrowUp') { event.preventDefault(); moveActive(Math.max(0, activeIndex - 1)) }
    else if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); onSelect(results[activeIndex] ?? results[0]) }
  }
  return { query, setQuery, results, activeIndex, setActiveIndex, handleListKeyDown }
}
