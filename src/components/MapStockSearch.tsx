import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import ToolbarChip from '@/components/ToolbarChip'
import { SearchIcon } from '@/components/icons/AppIcons'
import StockSearchList, { STOCK_SEARCH_LIST_WIDTH_CLASS } from '@/components/StockSearchList'
import { STOCK_SEARCH_QUERY_MAX_LENGTH, useStockSearch, type StockSearchRow } from '@/hooks/useStockSearch'
import type { HeatmapSectorNode } from '@/types/api'
import { MOBILE_POPUP_BACKDROP_CLASS, MOBILE_POPUP_Z_CLASS, mobilePopupTopBelowHeader } from '@/utils/mobilePopupScale'
import { swallowNextClick } from '@/utils/swallowNextClick'

// PC 툴바의 돋보기 — 날짜·시각 칩과 바탕·글자색·아이콘 크기·선 굵기가 같다. 공유 이미지에는 담지 않는다.
export function MapStockSearchChip({ isOpen, disabled, onToggle, buttonRef }: { isOpen: boolean; disabled: boolean; onToggle: () => void; buttonRef: RefObject<HTMLButtonElement | null> }) {
  return (
    <span data-capture-ignore className="flex shrink-0">
      <ToolbarChip bare>
        <button
          ref={buttonRef}
          type="button"
          aria-label="종목 검색"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          disabled={disabled}
          onClick={onToggle}
          className={`toolbar-badge-control flex h-6 items-center border-0 px-1.5 text-inherit outline-none transition-colors hover:bg-ui-control focus-visible:bg-ui-control disabled:pointer-events-none disabled:opacity-35 ${isOpen ? 'bg-ui-control' : 'bg-transparent'}`}
        >
          <SearchIcon strokeWidth={2.2} className="h-[15px] w-[15px] shrink-0" aria-hidden="true" />
        </button>
      </ToolbarChip>
    </span>
  )
}

// MOBILE 상단 줄의 돋보기 — 오른쪽 설정 아이콘과 크기·색·선 굵기가 같다.
export function MapStockSearchMobileButton({ isOpen, disabled, onToggle, buttonRef }: { isOpen: boolean; disabled: boolean; onToggle: () => void; buttonRef: RefObject<HTMLButtonElement | null> }) {
  return (
    <button ref={buttonRef} type="button" aria-label="종목 검색" aria-haspopup="dialog" aria-expanded={isOpen} disabled={disabled} onClick={onToggle} className="flex h-[44px] w-[40px] items-center justify-center border-0 bg-transparent p-0 text-ui-text disabled:opacity-35">
      <SearchIcon strokeWidth={1.4} className="h-[22px] w-[22px]" aria-hidden="true" />
    </button>
  )
}

const NO_HIDDEN_REASONS: ReadonlyMap<string, string> = new Map()

// MAP·CHART 종목 검색 창(2026-12-16 사용자 결정) — PC는 지도·차트 가운데, MOBILE은 글자판에 가리지 않게 상단 줄 바로 아래에 뜬다.
// 고른 뒤의 일(MAP은 그 종목으로 확대, CHART는 그 종목 차트로 이동)은 화면이 정한다. MAP에서 시가총액 범위·그룹 제외 등으로 지금 지도에 없는 종목은 흐리게 이유와 함께 보이고 고를 수 없다.
export default function MapStockSearch({ nodes, hiddenReasons = NO_HIDDEN_REASONS, isMobile, onSelect, onClose, triggerRef }: {
  nodes: readonly HeatmapSectorNode[]
  // 지금 지도에 없는 종목의 이유(종목 코드별). MAP만 넘긴다.
  hiddenReasons?: ReadonlyMap<string, string>
  isMobile: boolean
  onSelect: (row: StockSearchRow) => void
  onClose: () => void
  triggerRef: RefObject<HTMLButtonElement | null>
}) {
  const popupRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const { query, setQuery, results, activeIndex, setActiveIndex, handleListKeyDown } = useStockSearch(nodes, listRef)

  // 누른 버튼이 든 상단 줄 바로 아래에 둔다(MOBILE 팝업 규칙 4번).
  const [top, setTop] = useState(0)
  useLayoutEffect(() => {
    if (isMobile) setTop(mobilePopupTopBelowHeader(triggerRef.current))
  }, [isMobile, triggerRef])

  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (popupRef.current?.contains(target) || triggerRef.current?.contains(target)) return
      // MOBILE은 바깥 누름이 창만 닫고 아래 화면은 누르지 않는다. PC는 지도 위 어두운 막이 누름을 받는다.
      if (isMobile) swallowNextClick()
      onClose()
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [isMobile, onClose, triggerRef])

  const select = (row: StockSearchRow) => {
    if (!hiddenReasons.has(row.code)) onSelect(row)
  }
  const panel = (
    <div
      ref={popupRef}
      role="dialog"
      aria-label="종목 검색"
      data-capture-ignore
      onKeyDown={event => {
        if (event.key === 'Escape') { event.stopPropagation(); onClose(); triggerRef.current?.focus(); return }
        handleListKeyDown(event, select)
      }}
      className={`overflow-hidden bg-ui-panel text-sm font-normal text-ui-white shadow-2xl ${isMobile ? `fixed inset-x-3 rounded-xl ${MOBILE_POPUP_Z_CLASS}` : `relative ${STOCK_SEARCH_LIST_WIDTH_CLASS} max-w-[calc(100%-16px)] rounded-md border border-ui-border`}`}
      style={isMobile ? { top } : undefined}
    >
      <label className={`flex items-center gap-2 border-b border-ui-border px-3 ${isMobile ? 'h-[46px]' : 'h-10'}`}>
        <SearchIcon strokeWidth={1.8} className="h-[17px] w-[17px] shrink-0 text-ui-muted" aria-hidden="true" />
        <input
          autoFocus
          type="text"
          value={query}
          maxLength={STOCK_SEARCH_QUERY_MAX_LENGTH}
          // 한글 조합 중에는 maxLength를 넘는 글자가 잠깐 들어와 바로 잘라 낸다.
          onChange={event => setQuery(event.target.value.slice(0, STOCK_SEARCH_QUERY_MAX_LENGTH))}
          placeholder="종목명 · 코드 · 분류"
          aria-label="종목 검색어"
          autoComplete="off"
          // 글자가 16px보다 작으면 아이폰이 입력할 때 화면을 확대한다.
          className="min-w-0 flex-1 border-0 bg-transparent p-0 text-base text-ui-white outline-none placeholder:text-ui-muted"
        />
      </label>
      <StockSearchList results={results} activeIndex={activeIndex} onActivate={setActiveIndex} onSelect={select} listRef={listRef} isMobile={isMobile} fixedHeight hiddenReasonOf={row => hiddenReasons.get(row.code) ?? null} />
    </div>
  )
  if (!isMobile) {
    return (
      <div data-capture-ignore className="absolute inset-0 z-40 flex items-center justify-center bg-ui-background/50">
        {panel}
      </div>
    )
  }
  return createPortal(<><div aria-hidden="true" className={MOBILE_POPUP_BACKDROP_CLASS} />{panel}</>, document.body)
}
