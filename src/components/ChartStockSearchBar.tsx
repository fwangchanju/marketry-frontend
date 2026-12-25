import { useRef, useState } from 'react'
import { SearchBar } from '@/components/ReadOnlyTaxonomySheet'
import StockSearchList, { STOCK_SEARCH_LIST_WIDTH_CLASS } from '@/components/StockSearchList'
import ToolbarPopup from '@/components/ToolbarPopup'
import { DROPDOWN_PANEL_CLASS } from '@/components/dropdownStyle'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'
import { STOCK_SEARCH_QUERY_MAX_LENGTH, useStockSearch, type StockSearchRow } from '@/hooks/useStockSearch'
import type { HeatmapSectorNode } from '@/types/api'

// PC CHART 툴바의 종목 검색(2026-12-25 사용자 결정) — SECTOR·STOCK과 같은 검색창을 늘 펼쳐 두고, 누르면 달력처럼 바로 아래로 종목 목록이 열린다.
// 뒤 차트는 어둡게 하지 않는다. MOBILE과 MAP은 돋보기와 창(MapStockSearch)을 그대로 쓴다.
export default function ChartStockSearchBar({ nodes, onSelect }: {
  // 분류 트리를 받기 전에는 undefined이고, 그동안 목록은 열리지 않는다.
  nodes: readonly HeatmapSectorNode[] | undefined
  onSelect: (row: StockSearchRow) => void
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const { query, setQuery, results, activeIndex, setActiveIndex, handleListKeyDown } = useStockSearch(nodes, listRef)
  const isListShown = isOpen && !!nodes?.length

  // 닫으면 검색어도 비운다 — 다음에 열 때 다시 시가총액 상위 종목부터 보인다.
  const close = () => {
    setIsOpen(false)
    setQuery('')
  }
  const closeAndBlur = () => {
    close()
    rootRef.current?.querySelector('input')?.blur()
  }
  useCloseOnOutside(isOpen, closeAndBlur, [rootRef], { onEscape: null })

  const select = (row: StockSearchRow) => {
    closeAndBlur()
    onSelect(row)
  }

  return (
    <div
      ref={rootRef}
      data-capture-ignore
      className="relative z-40 flex items-center"
      onFocus={() => setIsOpen(true)}
      onKeyDown={event => {
        // Esc는 목록만 닫는다. 차트 화면의 Esc 닫기로 퍼지지 않게 막는다.
        if (event.key === 'Escape') { event.stopPropagation(); closeAndBlur() }
        else if (event.key === 'Tab') close()
        else if (isListShown) handleListKeyDown(event, select)
      }}
    >
      <SearchBar inline query={query} onChange={setQuery} placeholder="검색" ariaLabel="종목 검색" maxLength={STOCK_SEARCH_QUERY_MAX_LENGTH} />
      <ToolbarPopup open={isListShown} triggerRef={rootRef} popupRef={popupRef} ariaLabel="종목 검색 목록" className={`${STOCK_SEARCH_LIST_WIDTH_CLASS} overflow-hidden text-sm font-normal ${DROPDOWN_PANEL_CLASS}`}>
        <StockSearchList results={results} activeIndex={activeIndex} onActivate={setActiveIndex} onSelect={select} listRef={listRef} />
      </ToolbarPopup>
    </div>
  )
}
