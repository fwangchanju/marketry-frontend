import { POPUP_FRAME_CLASS } from '@/components/popupStyle'
import { DaySessionDot, DaySessionGuideSection } from '@/components/DaySessionMark'
import { SessionDot, SessionGuideTable } from '@/components/SessionGuideTable'
import { MARKET_SESSIONS } from '@/markets/marketSessions'
import type { DaySessionGuide } from '@/utils/daySessionGuide'
import type { SnapshotMarket } from '@/utils/markets'
import { useRef, useState } from 'react'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'
import { FONT_BAR_TIME } from '@/components/FontStyle'
import ToolbarChip from '@/components/ToolbarChip'
import ToolbarPopup from '@/components/ToolbarPopup'
import PopupHeader from '@/components/PopupHeader'

// 증시 세션 칩 — 눌러서 시간표를 안내한다. 세션 이름·시간표·색은 시장 정의(marketSessions)에서 받는다.
export default function MarketSessionChip({ market, session, dayGuide = null }: { market: SnapshotMarket; session: string; dayGuide?: DaySessionGuide | null }) {
  const { label, guide, dotColors, koreaRange } = MARKET_SESSIONS[market]
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef<HTMLSpanElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  useCloseOnOutside(isOpen, () => setIsOpen(false), [rootRef, popupRef])
  return (
    <span ref={rootRef} className="relative z-40 flex shrink-0">
      <ToolbarChip bare>
        <button type="button" aria-label={dayGuide ? `${label}, ${dayGuide.title}` : label} aria-expanded={isOpen} aria-haspopup="dialog" onClick={() => setIsOpen(open => !open)} className={`toolbar-badge-control flex h-6 items-center border-0 px-1.5 text-inherit outline-none transition-colors hover:bg-[var(--ui-control)] focus-visible:bg-[var(--ui-control)] ${isOpen ? 'bg-[var(--ui-control)]' : 'bg-transparent'}`}>
          <span className={`${FONT_BAR_TIME} flex items-center text-ui-white`}><SessionDot color={dotColors[session]} /><span>{session}</span></span>
        </button>
      </ToolbarChip>
      {dayGuide && <DaySessionDot className="-top-0.5 -right-0.5" />}
      {isOpen && (
        <ToolbarPopup open={isOpen} triggerRef={rootRef} popupRef={popupRef} ariaLabel={label} className={`w-max ${POPUP_FRAME_CLASS} p-2 text-sm font-normal tracking-normal`}>
          <PopupHeader>SESSION</PopupHeader>
          <SessionGuideTable rows={guide} dotColors={dotColors} koreaRange={koreaRange} />
          {dayGuide && <DaySessionGuideSection day={dayGuide} dotColors={dotColors} />}
        </ToolbarPopup>
      )}
    </span>
  )
}
