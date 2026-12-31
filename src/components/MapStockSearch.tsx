import { POPUP_FRAME_CLASS } from '@/components/popupStyle'
import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useOffHoverMute } from '@/hooks/useOffHoverMute'
import { useMapPopupPlace } from '@/hooks/useMapPopupPlace'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'
import { createPortal } from 'react-dom'
import { TOOLBAR_ICON_BUTTON_CLASS, TOOLBAR_ICON_CLASS, TOOLBAR_ICON_IDLE_CLASS, TOOLBAR_ICON_STROKE } from '@/components/toolbarIconButton'
import { SearchIcon } from '@/components/icons/AppIcons'
import StockSearchList, { STOCK_SEARCH_LIST_WIDTH_CLASS } from '@/components/StockSearchList'
import { STOCK_SEARCH_QUERY_MAX_LENGTH, useStockSearch, type StockSearchRow } from '@/hooks/useStockSearch'
import type { HeatmapSectorNode } from '@/types/api'
import { MOBILE_POPUP_BACKDROP_CLASS, MOBILE_POPUP_Z_CLASS, mobilePopupTopBelowHeader } from '@/utils/mobilePopupScale'

// PC 툴바의 돋보기 — 배지 바탕 없이 상단 영역 아이콘과 같은 규격이다(2026-12-19). 공유 이미지에는 담지 않는다.
export function MapStockSearchChip({ isOpen, disabled, onToggle, buttonRef }: { isOpen: boolean; disabled: boolean; onToggle: () => void; buttonRef: RefObject<HTMLButtonElement | null> }) {
  const hoverMute = useOffHoverMute(isOpen)
  return (
    <span data-capture-ignore className="flex shrink-0">
      <button
        ref={buttonRef}
        type="button"
        aria-label="종목 검색"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        disabled={disabled}
        {...hoverMute}
        onClick={onToggle}
        className={`${TOOLBAR_ICON_BUTTON_CLASS} ${isOpen ? 'text-[var(--brand)]' : TOOLBAR_ICON_IDLE_CLASS}`}
      >
        <SearchIcon strokeWidth={TOOLBAR_ICON_STROKE} className={TOOLBAR_ICON_CLASS} aria-hidden="true" />
      </button>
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

// MAP·CHART 종목 검색 창(2026-12-16 사용자 결정) — PC MAP은 지도 한가운데(2027-01-01 사용자 결정), MOBILE은 글자판에 가리지 않게 상단 줄 바로 아래에 뜬다.
// 고른 뒤의 일(MAP은 그 종목으로 확대, CHART는 그 종목 차트로 이동)은 화면이 정한다. MAP에서 시가총액 범위 등으로 지금 지도에 없는 종목은 흐리게 이유와 함께 보이고 고를 수 없다.
export default function MapStockSearch({ nodes, hiddenReasons = NO_HIDDEN_REASONS, isMobile, centered = false, onSelect, onClose, triggerRef }: {
  nodes: readonly HeatmapSectorNode[]
  // 지금 지도에 없는 종목의 이유(종목 코드별). MAP만 넘긴다.
  hiddenReasons?: ReadonlyMap<string, string>
  isMobile: boolean
  // PC에서 지도 한가운데에 둔다(MAP만).
  centered?: boolean
  onSelect: (row: StockSearchRow) => void
  onClose: () => void
  triggerRef: RefObject<HTMLButtonElement | null>
}) {
  const popupRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const place = useMapPopupPlace({ areaRef, popupRef, triggerRef, centered })
  const { query, setQuery, results, activeIndex, setActiveIndex, handleListKeyDown } = useStockSearch(nodes, listRef)

  // 누른 버튼이 든 상단 줄 바로 아래에 둔다(MOBILE 팝업 규칙 4번).
  const [top, setTop] = useState(0)
  useLayoutEffect(() => {
    if (isMobile) setTop(mobilePopupTopBelowHeader(triggerRef.current))
  }, [isMobile, triggerRef])

  // MOBILE은 바깥 누름이 창만 닫고, PC는 지도를 덮은 투명한 칸이 누름을 받는다. Esc는 차트 화면까지 닫지 않게 아래 창 안에서 처리한다.
  useCloseOnOutside(true, onClose, [popupRef, triggerRef], { onEscape: null, swallowTap: isMobile })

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
      className={`overflow-hidden text-sm font-normal ${POPUP_FRAME_CLASS} ${isMobile ? `fixed inset-x-3 ${MOBILE_POPUP_Z_CLASS}` : `absolute ${STOCK_SEARCH_LIST_WIDTH_CLASS} max-w-[calc(100%-16px)]`}`}
      style={isMobile ? { top } : { left: place.left, top: place.top }}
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
      <div ref={areaRef} data-capture-ignore className="absolute inset-0 z-40">
        {panel}
      </div>
    )
  }
  return createPortal(<><div aria-hidden="true" className={MOBILE_POPUP_BACKDROP_CLASS} />{panel}</>, document.body)
}
