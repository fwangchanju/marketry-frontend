import { TOOLBAR_ICON_BUTTON_CLASS, TOOLBAR_ICON_CLASS } from '@/components/toolbarIconButton'
import type { RateDirection } from '@/utils/leadingGroups'

const ON = { color: 'var(--brand)' }
const OFF = { color: 'var(--ui-muted)', opacity: 0.45 }

// CALENDAR 툴바의 상승·하락 바꾸기 — 보고 있는 쪽 삼각형만 청록이다(2026-12-30 사용자 결정, 글자·툴팁 없음).
export default function CalendarDirectionButton({ direction, onToggle }: { direction: RateDirection; onToggle: () => void }) {
  const isUp = direction === 'up'
  return (
    <button type="button" data-calendar-direction={direction} aria-label={isUp ? '하락 업종 보기' : '상승 업종 보기'} onClick={onToggle} className={`${TOOLBAR_ICON_BUTTON_CLASS} cursor-pointer`}>
      <svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" className={TOOLBAR_ICON_CLASS} aria-hidden="true">
        <path d="M6.2 7.5L10.6 16H1.8z" style={isUp ? ON : OFF} />
        <path d="M17.8 16L13.4 7.5h8.8z" style={isUp ? OFF : ON} />
      </svg>
    </button>
  )
}
