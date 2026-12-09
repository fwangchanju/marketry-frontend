import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { SearchBar } from '@/components/ReadOnlyTaxonomySheet'
import { DROPDOWN_GAP_PX, DROPDOWN_ITEM_CLASS, DROPDOWN_PANEL_CLASS, DROPDOWN_ROW_PX, DROPDOWN_SCROLL_CLASS, DROPDOWN_SNAP_ITEM_CLASS, dropdownListMaxHeight } from '@/components/dropdownStyle'
import type { HeatmapSectorNode } from '@/types/api'
import { chartRoute, type ChartRouteState } from '@/utils/chartRoute'
import type { ChartTreeStock } from '@/utils/chartTreeLookup'
import type { RouteMarket } from '@/utils/mobileMarketRoutes'
import { createStockMatcher } from '@/utils/stockSearch'

// 한 번에 보이는 결과 줄 수. 결과 개수는 제한하지 않는다(그룹 이름으로 찾으면 그룹 전체가 나와야 한다).
const VISIBLE_ROWS = 10
// 검색어 길이 한도 — 종목 하나를 찾는 칸이라 쉼표로 여러 개를 잇지 않는다.
const QUERY_MAX_LENGTH = 30

type SearchRow = ChartTreeStock & { alias: string | null; marketValue: number }

function collectRows(nodes: readonly HeatmapSectorNode[], parents: string[] = [], rows: SearchRow[] = []): SearchRow[] {
  for (const node of nodes) {
    const path = [...parents, node.sectorName]
    for (const item of node.items) rows.push({ code: item.stockCode, name: item.stockName, alias: item.alias, sectorPath: path, marketValue: item.totalMarketValue })
    collectRows(node.children, path, rows)
  }
  return rows
}

// CHART 배지 오른쪽의 종목 검색(2026-12-09 사용자 결정). 지금 보는 나라의 종목을 이름·코드·약칭(초성도 된다)으로 찾고,
// 고르면 그 종목 차트로 간다. 경로 줄은 그 나라 MARKETRY 분류의 경로다. 검색창 모양은 STOCK 화면의 검색창과 같다.
export default function ChartStockSearch({ market, nodes, marketLabel, mapPath }: {
  market: RouteMarket
  nodes: readonly HeatmapSectorNode[] | undefined
  marketLabel: string
  mapPath: string
}) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  // 결과는 시가총액 큰 순서 — 'ㅎㄷ'처럼 짧게 쳐도 큰 종목이 먼저 나온다.
  const rows = useMemo(() => (nodes ? collectRows(nodes).sort((a, b) => b.marketValue - a.marketValue) : []), [nodes])
  const results = useMemo(() => {
    if (query.trim() === '') return []
    // 분류 이름(대·중·소분류)으로도 찾는다 — '삼성 그룹'을 치면 그 그룹 종목이 모두 나온다(STOCK 표 검색과 같다).
    const matches = createStockMatcher<SearchRow>(query, row => ({ name: row.name, code: row.code, alias: row.alias, labels: row.sectorPath }))
    return rows.filter(matches)
  }, [rows, query])
  const showList = isOpen && query.trim() !== ''

  const select = (row: SearchRow) => {
    setQuery('')
    setIsOpen(false)
    const state: ChartRouteState = { stockName: row.name, sectorPath: row.sectorPath, marketLabel, mapPath }
    navigate(chartRoute(market, row.code), { state })
  }
  const moveActive = (next: number) => {
    setActiveIndex(next)
    listRef.current?.querySelectorAll('[role="option"]')[next]?.scrollIntoView({ block: 'nearest' })
  }
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') { setIsOpen(false); return }
    if (!showList || results.length === 0) return
    if (event.key === 'ArrowDown') { event.preventDefault(); moveActive(Math.min(results.length - 1, activeIndex + 1)) }
    else if (event.key === 'ArrowUp') { event.preventDefault(); moveActive(Math.max(0, activeIndex - 1)) }
    else if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); select(results[activeIndex] ?? results[0]) }
  }

  return (
    <div
      className="relative flex h-full items-center"
      onKeyDown={handleKeyDown}
      onFocus={() => setIsOpen(true)}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsOpen(false) }}
    >
      <SearchBar
        inline
        query={query}
        onChange={value => { setQuery(value); setActiveIndex(0); setIsOpen(true) }}
        placeholder="검색"
        ariaLabel="종목 검색"
        maxLength={QUERY_MAX_LENGTH}
      />
      {showList && (
        <div
          ref={listRef}
          role="listbox"
          aria-label="종목 검색 결과"
          className={`absolute left-0 top-full z-50 w-[320px] text-sm font-normal ${DROPDOWN_PANEL_CLASS} ${DROPDOWN_SCROLL_CLASS}`}
          style={{ marginTop: DROPDOWN_GAP_PX, maxHeight: dropdownListMaxHeight(VISIBLE_ROWS, DROPDOWN_ROW_PX, 2) }}
        >
          {results.length === 0 ? (
            <div className="flex items-center px-3 text-ui-muted" style={{ height: DROPDOWN_ROW_PX }}>검색 결과가 없습니다.</div>
          ) : results.map((row, index) => (
            <button
              key={row.code}
              type="button"
              role="option"
              aria-selected={index === activeIndex}
              // 누르는 순간 입력칸이 포커스를 잃어 목록이 닫히지 않게 한다.
              onMouseDown={event => event.preventDefault()}
              onClick={() => select(row)}
              onMouseEnter={() => setActiveIndex(index)}
              className={`flex w-full items-center gap-2 text-left ${DROPDOWN_ITEM_CLASS} ${DROPDOWN_SNAP_ITEM_CLASS} ${index === activeIndex ? 'bg-ui-white/10' : 'bg-transparent'}`}
              style={{ height: DROPDOWN_ROW_PX }}
            >
              <span className="min-w-0 truncate text-ui-white">{row.alias ?? row.name}</span>
              {/* 왜 나왔는지 알 수 있게 종목이 속한 마지막 분류 이름을 코드 앞에 흐리게 둔다. */}
              <span className="ml-auto min-w-0 truncate text-xs text-ui-muted">{row.sectorPath.at(-1)}</span>
              <span className="shrink-0 text-xs text-ui-muted tabular-nums">{row.code}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
