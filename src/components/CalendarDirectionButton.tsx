import { TOOLBAR_ICON_BUTTON_CLASS, TOOLBAR_ICON_CLASS } from '@/components/toolbarIconButton'
import type { RateDirection } from '@/utils/leadingGroups'

const ON = { color: 'var(--brand)' }
const OFF = { color: 'var(--ui-muted)', opacity: 0.45 }
// 전체(MAP)일 때는 옆 아이콘들과 같은 회색이다.
const ALL = { color: 'var(--ui-muted)' }

// 툴바의 상승·하락 바꾸기 — 보고 있는 쪽 삼각형만 청록이다(2026-12-30 사용자 결정, 글자·툴팁 없음).
// MAP은 누를 때마다 상승 → 하락 → 전체이고, 전체(null)는 두 삼각형이 모두 회색이다(2027-01-01 사용자 결정). hasAll이면 다음이 전체인 것을 이름으로 알린다.
export default function CalendarDirectionButton({ direction, hasAll = false, onToggle }: { direction: RateDirection | null; hasAll?: boolean; onToggle: () => void }) {
  const label = direction === 'up' ? '하락' : direction === 'down' && hasAll ? '전체' : '상승'
  return (
    <button type="button" data-capture-ignore={hasAll || undefined} data-calendar-direction={direction ?? 'all'} aria-label={`${label} ${hasAll ? '종목' : '업종'} 보기`} onClick={onToggle} className={`${TOOLBAR_ICON_BUTTON_CLASS} cursor-pointer`}>
      <svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" className={TOOLBAR_ICON_CLASS} aria-hidden="true">
        <path d="M6.2 7.5L10.6 16H1.8z" style={direction === null ? ALL : direction === 'up' ? ON : OFF} />
        <path d="M17.8 16L13.4 7.5h8.8z" style={direction === null ? ALL : direction === 'down' ? ON : OFF} />
      </svg>
    </button>
  )
}
