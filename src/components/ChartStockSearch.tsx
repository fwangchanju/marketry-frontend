import { useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { SearchBar } from '@/components/ReadOnlyTaxonomySheet'
import StockSearchList, { STOCK_SEARCH_LIST_WIDTH_CLASS } from '@/components/StockSearchList'
import { DROPDOWN_GAP_PX, DROPDOWN_PANEL_CLASS } from '@/components/dropdownStyle'
import { STOCK_SEARCH_QUERY_MAX_LENGTH, useStockSearch, type StockSearchRow } from '@/hooks/useStockSearch'
import type { HeatmapSectorNode } from '@/types/api'
import { chartRoute, type ChartRouteState } from '@/utils/chartRoute'
import type { RouteMarket } from '@/utils/mobileMarketRoutes'

// CHART 배지 오른쪽의 종목 검색(2026-12-09 사용자 결정). 지금 보는 나라의 종목을 이름·코드·약칭(초성도 된다)으로 찾고,
// 고르면 그 종목 차트로 간다. 경로 줄은 그 나라 MARKETRY 분류의 경로다. 검색창 모양은 STOCK 화면의 검색창과 같다.
export default function ChartStockSearch({ market, nodes, marketLabel, mapPath }: {
  market: RouteMarket
  nodes: readonly HeatmapSectorNode[] | undefined
  marketLabel: string
  mapPath: string
}) {
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const { query, setQuery, rows, results, activeIndex, setActiveIndex, handleListKeyDown } = useStockSearch(nodes, listRef)
  // 검색창을 누르면 검색어가 없어도 시가총액 상위 종목 목록이 열린다.
  const showList = isOpen && rows.length > 0

  const select = (row: StockSearchRow) => {
    setQuery('')
    setIsOpen(false)
    const state: ChartRouteState = { stockName: row.name, sectorPath: row.sectorPath, marketLabel, mapPath }
    navigate(chartRoute(market, row.code), { state })
  }
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Esc는 목록만 닫는다. 차트 화면의 'Esc로 닫기'까지 퍼지면 화면을 떠나므로 여기서 멈춘다.
    if (event.key === 'Escape') { event.stopPropagation(); setIsOpen(false); return }
    if (showList) handleListKeyDown(event, select)
  }

  return (
    <div
      className="relative flex h-full items-center"
      onKeyDown={handleKeyDown}
      onFocus={() => { setIsOpen(true); setActiveIndex(0) }}
      // 이미 포커스가 있는 검색창을 다시 눌러도(고른 뒤·Esc 뒤) 목록이 열린다.
      onPointerDown={event => { if ((event.target as HTMLElement).tagName === 'INPUT') setIsOpen(true) }}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsOpen(false) }}
    >
      <SearchBar
        inline
        query={query}
        onChange={value => { setQuery(value); setIsOpen(true) }}
        placeholder="검색"
        ariaLabel="종목 검색"
        maxLength={STOCK_SEARCH_QUERY_MAX_LENGTH}
      />
      {showList && (
        <div className={`absolute left-0 top-full z-50 overflow-hidden text-sm font-normal ${STOCK_SEARCH_LIST_WIDTH_CLASS} ${DROPDOWN_PANEL_CLASS}`} style={{ marginTop: DROPDOWN_GAP_PX }}>
          <StockSearchList results={results} activeIndex={activeIndex} onActivate={setActiveIndex} onSelect={select} listRef={listRef} />
        </div>
      )}
    </div>
  )
}
