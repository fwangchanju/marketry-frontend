import { MARKET_SESSIONS } from '@/markets/marketSessions'
import type { SnapshotMarket } from '@/utils/markets'
import { useEffect, useRef, useState } from 'react'
import { FONT_BAR_TIME } from '@/components/FontStyle'
import ToolbarChip from '@/components/ToolbarChip'
import ToolbarPopup from '@/components/ToolbarPopup'
import PopupHeader from '@/components/PopupHeader'

// 증시 세션 칩 — 눌러서 시간표를 안내한다. 세션 이름·시간표·색은 시장 정의(marketSessions)에서 받는다.
// 원과 글자 사이 여백: 배지는 4px, 팝업은 글자가 커서 8px로 넓힌다(2026-11-27 사용자 제보).
const SessionDot = ({ color, gapClass = 'mr-1' }: { color: string; gapClass?: string }) => <span aria-hidden="true" className={`${gapClass} inline-block h-2 w-2 rounded-full`} style={{ backgroundColor: color }} />


// 세션 안내 표 — 한국·일본·미국 세션 팝업이 함께 쓴다. 이름·시간 칸이고 칸 너비는 그 표의 가장 긴 글자에 맞춰 자동으로 정해진다.
// 가운데 설명 칸(영문·한자 읽기)은 2026-12-06 사용자 결정으로 지웠다. 시간은 작은 회색 글자다(옛 설명 칸과 같은 크기·색).
// koreaRange를 주면(미국) 현지 시간 뒤에 한국 시각을 괄호로 붙인다(예: 04:00~09:30 (한국 18:00~23:30)). 칸 이름 줄은 두지 않아 다른 시장과 모양이 같다.
export function SessionGuideTable({ rows, dotColors, koreaRange }: { rows: readonly { session: string; range: string }[]; dotColors: Readonly<Record<string, string>>; koreaRange?: (range: string) => string }) {
  const timeClass = 'text-center text-xs tabular-nums text-ui-muted'
  return (
    <div className={`grid ${koreaRange ? 'grid-cols-[auto_auto_auto]' : 'grid-cols-[auto_auto]'} items-center gap-x-3`}>
      {rows.map(row => (
        <div key={row.session} className={`${koreaRange ? 'col-span-3' : 'col-span-2'} grid grid-cols-subgrid items-center px-2 py-1`}>
          <span className="flex items-center">
            <SessionDot color={dotColors[row.session]} gapClass="mr-2" />
            {row.session}
          </span>
          <span className={timeClass}>{row.range}</span>
          {koreaRange && <span className={timeClass}>(한국 {koreaRange(row.range)})</span>}
        </div>
      ))}
    </div>
  )
}

export default function MarketSessionChip({ market, session }: { market: SnapshotMarket; session: string }) {
  const { label, guide, dotColors, koreaRange } = MARKET_SESSIONS[market]
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef<HTMLSpanElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!isOpen) return
    const handlePointerDown = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node) && !popupRef.current?.contains(event.target as Node)) setIsOpen(false) }
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setIsOpen(false) }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])
  return (
    <span ref={rootRef} className="relative z-40 flex shrink-0">
      <ToolbarChip bare>
        <button type="button" aria-label={label} aria-expanded={isOpen} aria-haspopup="dialog" onClick={() => setIsOpen(open => !open)} className={`toolbar-badge-control flex h-6 items-center border-0 px-1.5 text-inherit outline-none transition-colors hover:bg-[var(--ui-control)] focus-visible:bg-[var(--ui-control)] ${isOpen ? 'bg-[var(--ui-control)]' : 'bg-transparent'}`}>
          <span className={`${FONT_BAR_TIME} flex items-center text-ui-white`}><SessionDot color={dotColors[session]} /><span>{session}</span></span>
        </button>
      </ToolbarChip>
      {isOpen && (
        <ToolbarPopup open={isOpen} triggerRef={rootRef} popupRef={popupRef} ariaLabel={label} className="w-max rounded-md border border-ui-border bg-[var(--ui-panel)] p-2 text-sm font-normal tracking-normal text-ui-white shadow-xl">
          <PopupHeader>SESSION</PopupHeader>
          <SessionGuideTable rows={guide} dotColors={dotColors} koreaRange={koreaRange} />
        </ToolbarPopup>
      )}
    </span>
  )
}
