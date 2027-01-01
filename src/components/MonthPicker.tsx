import { useRef, useState } from 'react'
import { CalendarArrow, CalendarChoice, CalendarChoices } from '@/components/CalendarParts'
import { CalendarIcon } from '@/components/icons/AppIcons'
import { POPUP_FRAME_CLASS } from '@/components/popupStyle'
import ToolbarPopup from '@/components/ToolbarPopup'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'
import { useWheelStep } from '@/hooks/useWheelStep'
import { addMonths, toMonthKey, toShownMonth } from '@/utils/calendarMonth'
import { toMonthLabel } from '@/utils/format'

// 툴바의 월 배지. 모양과 휠 동작은 날짜 배지(DatePicker)와 같고, 누르면 월 선택만 열린다.
export default function MonthPicker({ month, firstMonth, liveMonth, onSelect }: {
  month: string
  firstMonth: string
  liveMonth: string
  onSelect: (month: string) => void
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [year, setYear] = useState(0)
  const rootRef = useRef<HTMLSpanElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  useCloseOnOutside(isOpen, () => setIsOpen(false), [rootRef, popupRef])
  const isAllowed = (key: string) => key >= firstMonth && key <= liveMonth
  useWheelStep(buttonRef, true, step => {
    const next = toMonthKey(addMonths(toShownMonth(month), step))
    if (isAllowed(next)) onSelect(next)
  })
  const toggle = () => {
    setYear(toShownMonth(month).year)
    setIsOpen(open => !open)
  }
  const isYearAllowed = (value: number) => value >= Number(firstMonth.slice(0, 4)) && value <= Number(liveMonth.slice(0, 4))
  return (
    <span ref={rootRef} className="relative z-40 flex items-center">
      <button
        ref={buttonRef}
        type="button"
        aria-label="월 선택"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={toggle}
        className={`toolbar-badge-control flex h-6 items-center gap-1 border-0 px-1.5 font-medium text-inherit outline-none transition-colors hover:bg-ui-control focus-visible:bg-ui-control ${isOpen ? 'bg-ui-control' : 'bg-transparent'}`}
      >
        <CalendarIcon strokeWidth={2.2} className="h-[15px] w-[15px] shrink-0" aria-hidden />
        <span>{toMonthLabel(month)}</span>
      </button>
      {isOpen && (
        <ToolbarPopup open triggerRef={rootRef} popupRef={popupRef} ariaLabel="월 선택 달력" className={`w-64 ${POPUP_FRAME_CLASS} p-2 text-sm font-normal tracking-normal text-ui-white`}>
          <div className="mb-1 flex items-center justify-between">
            <CalendarArrow label="이전 해" direction="previous" disabled={!isYearAllowed(year - 1)} onClick={() => setYear(year - 1)} />
            <span className="font-roboto-latin tabular-nums">{year}년</span>
            <CalendarArrow label="다음 해" direction="next" disabled={!isYearAllowed(year + 1)} onClick={() => setYear(year + 1)} />
          </div>
          <CalendarChoices label="월 선택">
            {Array.from({ length: 12 }, (_, monthIndex) => {
              const key = toMonthKey({ year, monthIndex })
              return <CalendarChoice key={key} isCurrent={key === month} isNow={key === liveMonth} disabled={!isAllowed(key)} onClick={() => { setIsOpen(false); onSelect(key) }}>{monthIndex + 1}월</CalendarChoice>
            })}
          </CalendarChoices>
        </ToolbarPopup>
      )}
    </span>
  )
}
