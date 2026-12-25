import type { ReactNode, RefObject } from 'react'
import { DROPDOWN_ITEM_CLASS, DROPDOWN_ROW_PX, DROPDOWN_SCROLL_CLASS, DROPDOWN_SNAP_ITEM_CLASS, dropdownListMaxHeight } from '@/components/dropdownStyle'
import type { StockSearchRow } from '@/hooks/useStockSearch'

const VISIBLE_ROWS = 10
// 폰에서는 손가락으로 누르기 쉽게 줄을 키우고, 글자판이 올라와도 목록이 보이게 7줄만 보인다.
const MOBILE_ROW_PX = 36
const MOBILE_VISIBLE_ROWS = 7
// 크림색 창의 줄 — 모양은 드롭다운 항목과 같고, 올린 줄은 흰색 대신 검정 10%다.
const CREAM_ITEM_CLASS = 'rounded-none border-0 text-ui-surface transition-colors hover:bg-black/10 focus-visible:bg-black/10'
// 목록이 든 창의 PC 폭 — 종목명 140px과 같은 폭의 분류 칸 셋이 들어간다.
export const STOCK_SEARCH_LIST_WIDTH_CLASS = 'w-[480px]'

// 종목 검색 결과 목록 — MAP·CHART 검색 창이 같이 쓴다(2026-12-16 사용자 결정). 검색어와 고른 줄은 useStockSearch가 맡는다.
// 칸은 종목명과 대·중·소분류(MOBILE은 폭이 모자라 대·중분류)이고, 분류 칸들은 남는 폭을 똑같이 나눈다.
export default function StockSearchList({ results, activeIndex, onActivate, onSelect, listRef, isMobile = false, cream = false, fixedHeight = false, hiddenReasonOf = () => null }: {
  results: readonly StockSearchRow[]
  activeIndex: number
  onActivate: (index: number) => void
  onSelect: (row: StockSearchRow) => void
  listRef: RefObject<HTMLDivElement | null>
  isMobile?: boolean
  // 크림색 창(PC MAP 검색 팝업) 위에 놓는다. 기본은 어두운 창이다.
  cream?: boolean
  // 결과가 적어도 목록 높이를 그대로 둔다 — 화면 가운데에 뜨는 창이 검색어를 칠 때마다 움직이지 않게 한다.
  fixedHeight?: boolean
  // 지금 지도에 없는 이유(MAP만). 이유가 있는 종목은 이름만 흐리게 보이고, 분류 자리에 이유가 항목명과 같은 회색으로 나온다.
  hiddenReasonOf?: (row: StockSearchRow) => string | null
}) {
  const rowPx = isMobile ? MOBILE_ROW_PX : DROPDOWN_ROW_PX
  const levels = isMobile ? ['대분류', '중분류'] : ['대분류', '중분류', '소분류']
  const listHeight = dropdownListMaxHeight(isMobile ? MOBILE_VISIBLE_ROWS : VISIBLE_ROWS, rowPx)
  const mutedClass = cream ? 'text-[var(--ui-popup-muted)]' : 'text-ui-muted'
  const activeClass = cream ? 'bg-black/10' : 'bg-ui-white/10'
  return (
    <>
      {/* 크림색 창은 6px 스크롤바 자리를 늘 비우므로 머리줄도 그만큼 줄여 칸을 맞춘다. */}
      <Columns rowPx={rowPx} name="종목명" className={`border-b text-xs ${cream ? 'border-black/15 !pr-[18px]' : 'border-ui-border'} ${mutedClass}`}>
        {levels.map(label => <span key={label} className="min-w-0 flex-1">{label}</span>)}
      </Columns>
      <div ref={listRef} role="listbox" aria-label="종목 검색 결과" className={`${DROPDOWN_SCROLL_CLASS} ${cream ? 'popup-scroll-list [scrollbar-gutter:stable]' : ''}`} style={fixedHeight ? { height: listHeight } : { maxHeight: listHeight }}>
        {results.length === 0 && <div className={`flex items-center px-3 ${mutedClass}`} style={{ height: rowPx }}>검색 결과가 없습니다.</div>}
        {results.map((row, index) => {
          const hiddenReason = hiddenReasonOf(row)
          const selectable = hiddenReason === null
          return (
            <button
              key={row.code}
              type="button"
              role="option"
              aria-selected={index === activeIndex}
              aria-disabled={!selectable}
              // 누르는 순간 입력칸이 포커스를 잃어 목록이 닫히지 않게 한다.
              onMouseDown={event => event.preventDefault()}
              onClick={() => onSelect(row)}
              onMouseEnter={() => onActivate(index)}
              className={`block w-full p-0 text-left ${cream ? CREAM_ITEM_CLASS : DROPDOWN_ITEM_CLASS} !px-0 ${DROPDOWN_SNAP_ITEM_CLASS} ${index === activeIndex ? activeClass : 'bg-transparent'}`}
            >
              <Columns rowPx={rowPx} name={row.name} nameClassName={selectable ? '' : 'opacity-50'}>
                {selectable
                  ? levels.map((label, level) => <span key={label} className={`min-w-0 flex-1 truncate text-xs ${cream ? '' : 'text-ui-text'}`}>{row.sectorPath[level] ?? ''}</span>)
                  : <span className={`min-w-0 flex-1 truncate text-xs ${mutedClass}`}>{hiddenReason}</span>}
              </Columns>
            </button>
          )
        })}
      </div>
    </>
  )
}

// 머리줄과 결과 줄이 같은 칸 폭을 쓴다.
function Columns({ rowPx, name, className = '', nameClassName = '', children }: { rowPx: number; name: string; className?: string; nameClassName?: string; children: ReactNode }) {
  return (
    <span className={`flex items-center gap-2 px-3 ${className}`} style={{ height: rowPx }}>
      <span className={`w-[140px] shrink-0 truncate ${nameClassName}`}>{name}</span>
      {children}
    </span>
  )
}
