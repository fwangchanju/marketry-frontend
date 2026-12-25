import type { ReactNode } from 'react'
import { ChevronDownIcon } from '@/components/icons/AppIcons'
import { WEEKDAY_LABELS } from '@/utils/calendarMonth'
import { MOBILE_TOUCH_MIN_SIZE_CLASS } from '@/utils/mobilePopupScale'

// 시세 날짜 달력(DatePicker)과 배너 게시 일정 달력(BannerDatePicker)이 같이 쓰는 겉모양(2026-12-24 공통화).
// 무엇을 고를 수 있는지와 자료를 받는 일은 각 달력이 맡는다.

// 이전·다음 화살표. double은 한 번에 멀리(1년·10년) 옮기는 겹화살표다.
export function CalendarArrow({ label, direction, double = false, disabled, onClick }: { label: string; direction: 'previous' | 'next'; double?: boolean; disabled: boolean; onClick: () => void }) {
  const turn = direction === 'previous' ? 'rotate-90' : '-rotate-90'
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="flex h-7 w-7 items-center justify-center border-0 bg-transparent text-ui-text hover:text-brand disabled:cursor-not-allowed disabled:text-ui-muted disabled:hover:text-ui-muted">
      <ChevronDownIcon className={`h-4 w-4 ${turn}`} />
      {double && <ChevronDownIcon className={`-ml-2.5 h-4 w-4 ${turn}`} />}
    </button>
  )
}

// 화살표 사이의 "2026년"·"12월" 글자 버튼.
export function CalendarTitleButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-label={label} onClick={onClick} className="border-0 bg-transparent p-0 font-roboto-latin font-normal tabular-nums text-ui-white hover:text-brand">{children}</button>
}

export function CalendarWeekdays() {
  return (
    <div className="mb-0.5 grid grid-cols-7 border-b border-ui-border text-center text-[13px] font-normal text-ui-muted">
      {WEEKDAY_LABELS.map(label => <span key={label} className="py-1">{label}</span>)}
    </div>
  )
}

// 날짜 한 칸의 원. 오늘은 청록 테두리, 고른 날은 청록 바탕이고, 쉬는 날은 holidayColor(등락률 +8% 색)로 적는다.
export function CalendarDayButton({ day, isToday, isSelected, isHoliday, holidayColor, disabled = false, onClick, onHover }: {
  day: number
  isToday: boolean
  isSelected: boolean
  isHoliday: boolean
  holidayColor?: string
  disabled?: boolean
  onClick: () => void
  onHover?: (isOver: boolean) => void
}) {
  const color = isSelected
    ? 'bg-brand-surface font-semibold text-ui-white'
    : `bg-transparent ${isToday ? 'font-semibold text-ui-white' : isHoliday && holidayColor ? '' : disabled || isHoliday ? 'text-ui-muted' : 'text-ui-white'} ${disabled ? 'cursor-not-allowed' : 'hover:bg-brand-surface hover:text-ui-on-dark'}`
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={isSelected}
      aria-current={isToday ? 'date' : undefined}
      onClick={onClick}
      onMouseEnter={() => { if (!disabled) onHover?.(true) }}
      onMouseLeave={() => onHover?.(false)}
      className={`relative flex h-7 w-7 items-center justify-center rounded-full border-2 ${MOBILE_TOUCH_MIN_SIZE_CLASS} ${isToday ? 'border-brand' : 'border-transparent'} ${color}`}
      style={!isSelected && !isToday && isHoliday && holidayColor ? { color: holidayColor } : undefined}
    >
      {day}
    </button>
  )
}

// 월·년 선택 화면의 칸 12개.
export function CalendarChoices({ label, children }: { label: string; children: ReactNode }) {
  return <div role="group" aria-label={label} className="grid min-h-[13.5rem] grid-cols-4 content-center gap-y-3 font-roboto-latin tabular-nums">{children}</div>
}

// 월·년 한 칸. 이번 달·올해는 청록 테두리다. isDimmed는 고를 수 있지만 흐리게 적는 칸(앞뒤 10년의 년도)이다.
export function CalendarChoice({ isCurrent, isNow, isDimmed = false, disabled = false, onClick, children }: { isCurrent: boolean; isNow: boolean; isDimmed?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={isCurrent}
      onClick={onClick}
      className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full border-2 bg-transparent ${isNow ? 'border-brand' : 'border-transparent'} ${!isCurrent && (disabled || isDimmed) ? 'text-ui-muted' : 'text-ui-white'} ${disabled ? 'cursor-not-allowed' : 'hover:bg-brand-surface hover:text-ui-on-dark'}`}
    >
      {children}
    </button>
  )
}
