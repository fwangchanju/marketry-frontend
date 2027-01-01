import type { ComponentProps, ReactNode } from 'react'
import { FilterIcon } from '@/components/ColumnFilterButton'
import { STOCK_CHECKBOX_COLUMN_PX, STOCK_HEADER_ROW_PX } from '@/utils/stockTableColumns'

// STOCK·SECTOR·MEMBER 표가 같이 쓰는 겉모양. 선 색·머리줄·선택 칸·필터 초기화 버튼은 여기서만 정하고, 표마다 따로 적지 않는다(2026-12-24 사용자 결정).
// 바깥 테두리와 바닥 위치는 MainFrame, 줄 높이와 마지막 칸 선은 ScrollArea의 rowPx와 index.css의 .sheet-table이 정한다.

const TABLE_CLASS = 'nes-table is-dark sheet-table w-full table-fixed text-sm [border-collapse:separate] [border-spacing:0] [&_td]:border-ui-border [&_th]:border-ui-white/20 [&_th]:border-b-0 [&_th]:py-1'
// 머리줄 바탕·글자·아래 선. 머리줄을 표 밖에 따로 그리는 SECTOR도 이 값을 쓴다.
export const SHEET_HEADER_CLASS = 'bg-[var(--ui-panel)] text-sm font-bold text-ui-white'
export const SHEET_HEADER_LINE_CLASS = 'shadow-[inset_0_-1px_0_var(--ui-border)]'
const CHECKBOX_CELL_STYLE = { width: STOCK_CHECKBOX_COLUMN_PX, minWidth: STOCK_CHECKBOX_COLUMN_PX, maxWidth: STOCK_CHECKBOX_COLUMN_PX, paddingLeft: 0, paddingRight: 0 } as const
const CHECKBOX_CLASS = 'mx-auto my-0 block thin-check'

// tightCells: 칸 안에 24px 배지가 들어가 위아래 여백을 두지 않는 표(SECTOR).
export function SheetTable({ className = '', tightCells = false, ...rest }: ComponentProps<'table'> & { tightCells?: boolean }) {
  return <table className={`${TABLE_CLASS} ${tightCells ? '' : '[&_td]:py-1'} ${className}`} {...rest} />
}

// 스크롤해도 위에 남는 머리줄. children은 머리칸(SheetHeadCell·SheetSelectAllCell)이다.
export function SheetHead({ children }: { children: ReactNode }) {
  return (
    <thead className="sticky top-0 z-10 [&_th]:shadow-[inset_0_-1px_0_var(--ui-border)]">
      <tr style={{ height: STOCK_HEADER_ROW_PX }}>{children}</tr>
    </thead>
  )
}

export function SheetHeadCell({ className = '', ...rest }: ComponentProps<'th'>) {
  return <th scope="col" className={`whitespace-nowrap px-0 text-center align-middle ${SHEET_HEADER_CLASS} ${className}`} {...rest} />
}

// 머리줄의 전체 선택 칸. 체크박스 밖을 눌러도 되고, 체크박스를 누른 경우는 onChange가 처리하므로 두 번 바꾸지 않는다.
export function SheetSelectAllCell({ label, checked, disabled = false, onToggle }: { label: string; checked: boolean; disabled?: boolean; onToggle: () => void }) {
  return (
    <th
      className={`px-0 text-center ${SHEET_HEADER_CLASS} ${disabled ? '' : 'cursor-pointer'}`}
      style={CHECKBOX_CELL_STYLE}
      onClick={event => { if (!disabled && (event.target as HTMLElement).tagName !== 'INPUT') onToggle() }}
    >
      <input type="checkbox" aria-label={label} className={CHECKBOX_CLASS} checked={checked} disabled={disabled} onChange={onToggle} />
    </th>
  )
}

// 줄의 선택 칸. 상태는 줄을 누를 때 바꾸므로(useRowRangeSelection) onChange는 제어되는 체크박스에 필요한 자리표시다.
export function SheetSelectCell({ label, checked, disabled = false, className = '' }: { label: string; checked: boolean; disabled?: boolean; className?: string }) {
  return (
    <td className={`text-center ${className}`} style={CHECKBOX_CELL_STYLE}>
      <input type="checkbox" aria-label={label} className={CHECKBOX_CLASS} checked={checked} disabled={disabled} onChange={() => {}} />
    </td>
  )
}

// 검색창 옆 "필터 초기화". 걸린 필터가 있을 때만 쓰는 쪽에서 그린다.
export function FilterResetButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="toolbar-badge flex h-6 items-center gap-1 whitespace-nowrap rounded border border-ui-border bg-transparent px-2 text-sm font-normal text-ui-text transition-colors hover:border-[var(--sheet-accent,var(--brand))] hover:text-[var(--sheet-accent,var(--brand))]">
      <FilterIcon className="h-3.5 w-3.5 shrink-0 text-[var(--sheet-accent,var(--brand))]" />
      필터 초기화
    </button>
  )
}
