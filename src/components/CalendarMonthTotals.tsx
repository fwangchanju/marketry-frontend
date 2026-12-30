import { useRef, useState } from 'react'
import { TrophyIcon } from '@/components/icons/AppIcons'
import { POPUP_FRAME_CLASS } from '@/components/popupStyle'
import { TOOLBAR_ICON_BUTTON_CLASS, TOOLBAR_ICON_CLASS, TOOLBAR_ICON_STROKE } from '@/components/toolbarIconButton'
import ToolbarPopup from '@/components/ToolbarPopup'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'
import { monthTotals, type GroupRate, type RateDirection } from '@/utils/leadingGroups'

const ROW_CLASS = 'grid w-full grid-cols-[18px_minmax(0,1fr)_64px_44px] items-center gap-1.5 px-1.5'

// CALENDAR 툴바의 월간 누적 창. 줄을 누르면 달력에서 그 그룹이 상위에 든 날만 진하게 남는다(2026-12-30 사용자 결정).
export default function CalendarMonthTotals({ month, days, direction, pickedGroup, onPick, rateText, disabled }: {
  month: string
  // 그 달 거래일마다의 그룹 등락률. 고른 분류 단계의 것이다.
  days: readonly (readonly GroupRate[])[]
  direction: RateDirection
  pickedGroup: string | null
  onPick: (group: string | null) => void
  rateText: (value: number) => string
  // 그 달을 아직 다 받지 못했으면 누적이 틀리므로 열지 않는다.
  disabled: boolean
}) {
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef<HTMLSpanElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  // 창을 연 채 상승·하락을 바꿔 볼 수 있게 삼각형은 눌러도 닫지 않는다.
  useCloseOnOutside(isOpen, () => setIsOpen(false), [rootRef, popupRef, '[data-calendar-direction]'])
  const isShown = isOpen && !disabled
  const title = `${Number(month.slice(5))}월 누적 ${direction === 'up' ? '상승' : '하락'}`
  return (
    <span ref={rootRef} className="relative z-40 flex items-center">
      <button type="button" aria-label="월간 누적 상위 그룹" aria-expanded={isShown} aria-haspopup="dialog" disabled={disabled} onClick={() => setIsOpen(open => !open)} className={`${TOOLBAR_ICON_BUTTON_CLASS} cursor-pointer ${isShown ? 'text-[var(--brand)]' : ''}`}>
        <TrophyIcon strokeWidth={TOOLBAR_ICON_STROKE} className={TOOLBAR_ICON_CLASS} aria-hidden />
      </button>
      {isShown && (
        <ToolbarPopup open triggerRef={rootRef} popupRef={popupRef} ariaLabel={title} className={`right-0 !left-auto max-h-[calc(100dvh-133px)] w-[272px] overflow-y-auto ${POPUP_FRAME_CLASS} p-2.5 text-[13px] font-normal tracking-normal`}>
          <div className="flex items-baseline justify-between px-1.5 pb-2 text-[14px]">
            <b>{title}</b>
            <span className="text-[12px] text-ui-muted">{days.length}거래일</span>
          </div>
          <div className={`${ROW_CLASS} mb-[3px] h-[22px] border-b border-ui-border text-[11px] text-ui-muted`}>
            <span className="col-start-2">그룹</span>
            <span className="text-right">누적</span>
            <span className="text-right">3위 안</span>
          </div>
          {monthTotals(days, direction).map(({ name, value, leadingDays }, index) => {
            // 하루도 3위 안에 든 적이 없으면 달력에서 짚어 줄 날이 없어 누르지 않는다.
            const isPicked = pickedGroup === name
            return (
              <button key={name} type="button" data-month-total={name} aria-pressed={isPicked} disabled={leadingDays === 0} onClick={() => onPick(isPicked ? null : name)} className={`${ROW_CLASS} h-[26px] rounded border-0 text-left text-ui-white tabular-nums transition-colors enabled:cursor-pointer enabled:hover:bg-[var(--ui-popup-row-hover)] focus-visible:bg-[var(--ui-popup-row-hover)] ${isPicked ? 'bg-[var(--ui-popup-row-hover)]' : 'bg-transparent'}`}>
                <span className="text-ui-muted">{index + 1}</span>
                <span className="truncate font-semibold">{name}</span>
                <b className="text-right">{rateText(value)}</b>
                <span className="text-right text-ui-muted">{leadingDays}일</span>
              </button>
            )
          })}
        </ToolbarPopup>
      )}
    </span>
  )
}
