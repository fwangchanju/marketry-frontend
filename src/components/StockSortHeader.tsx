import type { ReactNode } from 'react'

export type HeaderSortState = 'asc' | 'desc' | null

// 채운 세모(2027-01-01 사용자 선택) — 펼치는 배지의 꺽쇠와 구분된다.
function Arrow({ direction, active }: { direction: 'asc' | 'desc'; active: boolean }) {
  return (
    <svg
      viewBox="0 0 12 8"
      className={`h-2 w-3 group-hover/sort:text-[var(--brand)] ${active ? 'text-[var(--brand)]' : 'text-ui-muted'}`}
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={1.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={direction === 'asc' ? 'M2 6.6h8L6 1.6z' : 'M2 1.4h8L6 6.4z'} />
    </svg>
  )
}

// 표·목록의 정렬 머리글 — 지금 정렬한 칸에만 화살표 하나(▾ 큰 순, ▴ 작은 순)를 글자 오른쪽에 둔다(2027-01-01 사용자 결정, 전에는 항목명 위아래에 화살표를 뒀다).
// 화살표 자리는 정렬하지 않은 칸에도 비워 둬서, 정렬을 바꿔도 글자가 움직이지 않는다.
export function InlineSortHeader({ label, state, onSort, className = '' }: { label: string; state: HeaderSortState; onSort?: () => void; className?: string }) {
  const arrow = <span className="w-3 shrink-0">{state && <Arrow direction={state} active />}</span>
  const content = <>{label}{arrow}</>
  const layout = `flex items-center gap-0.5 whitespace-nowrap ${className}`
  if (!onSort) return <span className={layout}>{content}</span>
  return <button type="button" onClick={onSort} className={`group/sort cursor-pointer border-0 bg-transparent p-0 text-inherit hover:text-[var(--brand)] ${layout}`}>{content}</button>
}

// 종목·그룹·회원 표의 머리글 칸 — 글자만 칸 한가운데에 두고, 화살표는 다른 화면처럼 글자 뒤, filter(필터 아이콘)는 글자 앞에 자리를 차지하지 않게 붙인다(2027-01-02 사용자 결정, 전에는 서로 반대였다).
// 그래서 정렬을 바꾸거나 필터가 있어도 글자가 움직이지 않는다.
export default function StockSortHeader({ label, state, filter, onSort }: { label: string; state: HeaderSortState; filter?: ReactNode; onSort?: () => void }) {
  const content = <>{label}{state && <span className="absolute left-full top-1/2 ml-0.5 w-3 -translate-y-1/2"><Arrow direction={state} active /></span>}</>
  const layout = 'relative whitespace-nowrap leading-4'
  return (
    <span className="mx-auto block w-fit">
      <span className="relative flex items-center">
        {filter && <span className="absolute right-full top-1/2 mr-0.5 -translate-y-1/2">{filter}</span>}
        {onSort
          ? <button type="button" onClick={onSort} className={`group/sort cursor-pointer border-0 bg-transparent p-0 text-inherit hover:text-[var(--brand)] ${layout}`}>{content}</button>
          : <span className={layout}>{content}</span>}
      </span>
    </span>
  )
}
