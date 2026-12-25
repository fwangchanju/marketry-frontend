import { POPUP_FRAME_CLASS } from '@/components/popupStyle'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarIcon } from '@/components/icons/AppIcons'
import { CalendarArrow, CalendarChoice, CalendarChoices, CalendarDayButton, CalendarTitleButton, CalendarWeekdays } from '@/components/CalendarParts'
import { addMonths, monthCells, toMonthKey, toShownMonth, type ShownMonth } from '@/utils/calendarMonth'
import { getKstDate } from '@/utils/tradingWindow'
import { usePopupPosition } from '@/hooks/usePopupPosition'
import { usePopupBounds } from '@/hooks/usePopupBounds'
import { useHeatmapColorScale } from '@/hooks/useHeatmapColorScale'
import { resolveHeatmapColor } from '@/utils/heatmapColorScale'
import { KOREAN_PUBLIC_HOLIDAY_DATES } from '@/utils/koreanPublicHolidayDates'
import { DROPDOWN_GAP_PX } from '@/components/dropdownStyle'

type CalendarView = 'day' | 'month' | 'year'

const MIN_YEAR = 2000
const MAX_YEAR = 2099
const POPUP_WIDTH = 256

function parseDate(value: string | null): ShownMonth | null {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null
  return { year, monthIndex: month - 1 }
}

export default function BannerDatePicker({
  label,
  displayValue,
  selectedDate,
  disabled,
  dateAnimationKey,
  onSelect,
}: {
  label: string
  displayValue: string
  selectedDate: string | null
  disabled: boolean
  dateAnimationKey?: number
  onSelect: (date: string) => void
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const [isDateHighlighted, setIsDateHighlighted] = useState(false)
  const previousDateAnimationKey = useRef(dateAnimationKey)
  const [view, setView] = useState<CalendarView>('day')
  const [shownMonth, setShownMonth] = useState<ShownMonth>(() => parseDate(selectedDate) ?? parseDate(getKstDate(new Date()))!)
  const [pickerYear, setPickerYear] = useState(shownMonth.year)
  const [decadeStart, setDecadeStart] = useState(Math.floor(shownMonth.year / 10) * 10)
  const { data: colorScale } = useHeatmapColorScale()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const closeOnScroll = useCallback(() => setIsOpen(false), [])
  const position = usePopupPosition(isOpen, setIsOpen, triggerRef, popupRef, undefined, 0.8, false, false)
  const popupBounds = usePopupBounds(isOpen, position !== null, triggerRef, popupRef, POPUP_WIDTH, closeOnScroll)

  useEffect(() => {
    if (dateAnimationKey === undefined || previousDateAnimationKey.current === dateAnimationKey) return
    previousDateAnimationKey.current = dateAnimationKey
    const timers = [window.setTimeout(() => setIsDateHighlighted(true)), window.setTimeout(() => setIsDateHighlighted(false), 1500)]
    return () => timers.forEach(timer => window.clearTimeout(timer))
  }, [dateAnimationKey])

  const toggleCalendar = () => {
    if (disabled) return
    if (isOpen) {
      setIsOpen(false)
      return
    }
    const initialMonth = parseDate(selectedDate) ?? parseDate(getKstDate(new Date()))!
    setShownMonth(initialMonth)
    setPickerYear(initialMonth.year)
    setDecadeStart(Math.floor(initialMonth.year / 10) * 10)
    setView('day')
    setIsOpen(true)
  }

  const openYearView = () => {
    const year = view === 'month' ? pickerYear : shownMonth.year
    setPickerYear(year)
    setDecadeStart(Math.floor(year / 10) * 10)
    setView('year')
  }

  const { firstWeekday, cells } = monthCells(shownMonth)
  const currentMonthKey = toMonthKey(shownMonth)
  const todayDate = getKstDate(new Date())
  const currentMonth = toShownMonth(todayDate)
  const nextMonth = addMonths(shownMonth, 1)
  const canMovePrevious = currentMonthKey > `${MIN_YEAR}-01`
  const canMoveNext = nextMonth.year <= MAX_YEAR
  const holidayColor = colorScale ? resolveHeatmapColor(5, colorScale) : undefined

  const selectDay = (day: number) => {
    onSelect(`${currentMonthKey}-${String(day).padStart(2, '0')}`)
    setIsOpen(false)
  }

  const selectToday = () => {
    const today = getKstDate(new Date())
    onSelect(today)
    setShownMonth(parseDate(today)!)
    setIsOpen(false)
  }

  let popupLeft = 8
  let popupWidth = POPUP_WIDTH
  if (position && typeof window !== 'undefined') {
    popupWidth = Math.min(POPUP_WIDTH, window.innerWidth - 16)
    popupLeft = Math.max(8, Math.min(position.left, window.innerWidth - popupWidth - 8))
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`${label} 날짜 선택 ${displayValue || '날짜 미선택'}`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        disabled={disabled}
        onClick={toggleCalendar}
        onPointerEnter={() => setIsHovered(true)}
        onPointerLeave={() => setIsHovered(false)}
        className={`relative flex h-[25px] w-[140px] shrink-0 items-center rounded-[4px] border-0 pl-6 pr-1 text-left text-[13px]/[16px] font-medium tabular-nums text-ui-white transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-35 ${isOpen ? 'bg-brand-surface hover:bg-brand-surface-hover' : isHovered ? 'bg-ui-control-hover' : 'bg-[var(--ui-control)]'}`}
      >
        <CalendarIcon aria-hidden="true" className="absolute left-[5px] h-3.5 w-3.5 text-ui-white" />
        <span className={`truncate transition-colors duration-300 ${isDateHighlighted ? 'text-[var(--brand)]' : ''}`}>{displayValue || 'yyyy. mm. dd.'}</span>
      </button>
      {isOpen && position && createPortal(
        <div
          ref={popupRef}
          role="dialog"
          aria-label={`${label} 날짜 선택 달력`}
          data-banner-date-picker=""
          style={{
            position: 'fixed',
            top: popupBounds?.top ?? position.top + (position.openUpward ? -DROPDOWN_GAP_PX : DROPDOWN_GAP_PX),
            left: popupBounds?.left ?? popupLeft,
            width: popupBounds?.width ?? popupWidth,
            maxHeight: popupBounds ? `${popupBounds.maxHeight}px` : undefined,
            overflowY: popupBounds ? 'auto' : undefined,
            visibility: popupBounds?.visible === false ? 'hidden' : undefined,
          }}
          className={`z-50 ${POPUP_FRAME_CLASS} p-2 text-sm font-normal tracking-normal`}
          onClick={event => event.stopPropagation()}
        >
          <div className="mb-2 flex justify-center border-b border-ui-border pb-2">
            <button
              type="button"
              onClick={selectToday}
              className="flex h-6 shrink-0 items-center justify-center rounded border-0 bg-ui-control px-2.5 text-center text-[13px] font-semibold leading-none text-ui-white transition-colors hover:bg-ui-control-hover"
            >
              오늘
            </button>
          </div>
          <div className="relative w-full min-w-0">
            {view === 'day' && (
              <>
                <div className="mb-1 flex items-center justify-between">
                  <span className="flex items-center">
                    <CalendarArrow label="이전 해" direction="previous" double disabled={shownMonth.year <= MIN_YEAR} onClick={() => setShownMonth(month => addMonths(month, -12))} />
                    <CalendarArrow label="이전 달" direction="previous" disabled={!canMovePrevious} onClick={() => setShownMonth(month => addMonths(month, -1))} />
                  </span>
                  <span className="flex items-center gap-1">
                    <CalendarTitleButton label="년 선택" onClick={openYearView}>{shownMonth.year}년</CalendarTitleButton>
                    <CalendarTitleButton label="월 선택" onClick={() => { setPickerYear(shownMonth.year); setView('month') }}>{shownMonth.monthIndex + 1}월</CalendarTitleButton>
                  </span>
                  <span className="flex items-center">
                    <CalendarArrow label="다음 달" direction="next" disabled={!canMoveNext} onClick={() => setShownMonth(month => addMonths(month, 1))} />
                    <CalendarArrow label="다음 해" direction="next" double disabled={shownMonth.year >= MAX_YEAR} onClick={() => setShownMonth(month => addMonths(month, 12))} />
                  </span>
                </div>
                <div className="flex min-h-[13.5rem] flex-col">
                  <CalendarWeekdays />
                  <div className="grid flex-1 grid-cols-7 grid-rows-6 text-center font-roboto-latin tabular-nums">
                    {cells.map((day, index) => {
                      if (day === null) return <span key={`blank-${index}`} />
                      const date = `${currentMonthKey}-${String(day).padStart(2, '0')}`
                      const isToday = date === todayDate
                      const isSelected = date === selectedDate
                      const weekday = (firstWeekday + day - 1) % 7
                      const isHoliday = weekday === 0 || weekday === 6 || KOREAN_PUBLIC_HOLIDAY_DATES.has(date)
                      return (
                        <div key={date} className="my-0.5 flex h-7 items-center justify-center">
                          <CalendarDayButton day={day} isToday={isToday} isSelected={isSelected} isHoliday={isHoliday} holidayColor={holidayColor} onClick={() => selectDay(day)} />
                        </div>
                      )
                    })}
                  </div>
                </div>
              </>
            )}
            {view === 'month' && (
              <>
                <div className="mb-1 flex items-center justify-between">
                  <CalendarArrow label="이전 해" direction="previous" disabled={pickerYear <= MIN_YEAR} onClick={() => setPickerYear(year => year - 1)} />
                  <CalendarTitleButton label="년 선택" onClick={openYearView}>{pickerYear}년</CalendarTitleButton>
                  <CalendarArrow label="다음 해" direction="next" disabled={pickerYear >= MAX_YEAR} onClick={() => setPickerYear(year => year + 1)} />
                </div>
                <CalendarChoices label="월 선택">
                  {Array.from({ length: 12 }, (_, monthIndex) => (
                    <CalendarChoice key={monthIndex} isCurrent={pickerYear === shownMonth.year && monthIndex === shownMonth.monthIndex} isNow={pickerYear === currentMonth.year && monthIndex === currentMonth.monthIndex} onClick={() => { setShownMonth({ year: pickerYear, monthIndex }); setView('day') }}>{monthIndex + 1}월</CalendarChoice>
                  ))}
                </CalendarChoices>
              </>
            )}
            {view === 'year' && (
              <>
                <div className="mb-1 flex items-center justify-between">
                  <CalendarArrow label="이전 10년" direction="previous" disabled={decadeStart <= MIN_YEAR} onClick={() => setDecadeStart(start => start - 10)} />
                  <span className="font-roboto-latin font-normal tabular-nums">{decadeStart} - {decadeStart + 9}</span>
                  <CalendarArrow label="다음 10년" direction="next" disabled={decadeStart + 10 > MAX_YEAR} onClick={() => setDecadeStart(start => start + 10)} />
                </div>
                <CalendarChoices label="년 선택 목록">
                  {Array.from({ length: 12 }, (_, offset) => decadeStart - 1 + offset).map(year => (
                    <CalendarChoice key={year} isCurrent={year === shownMonth.year} isNow={year === currentMonth.year} isDimmed={year < decadeStart || year > decadeStart + 9} disabled={year < MIN_YEAR || year > MAX_YEAR} onClick={() => { setPickerYear(year); setDecadeStart(Math.floor(year / 10) * 10); setView('month') }}>{year}</CalendarChoice>
                  ))}
                </CalendarChoices>
              </>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
