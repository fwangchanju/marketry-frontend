import { useRef, useState } from 'react'
import { TrophyIcon } from '@/components/icons/AppIcons'
import { POPUP_FRAME_CLASS } from '@/components/popupStyle'
import { TotalsColumns, TotalsRows, TotalsTitle, type MonthTotalsProps } from '@/components/CalendarTotalsRows'
import { TOOLBAR_ICON_BUTTON_CLASS, TOOLBAR_ICON_CLASS, TOOLBAR_ICON_STROKE } from '@/components/toolbarIconButton'
import ToolbarPopup from '@/components/ToolbarPopup'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'
import { monthTotals, monthTotalsTitle } from '@/utils/leadingGroups'

const ROW_CLASS = 'grid w-full grid-cols-[18px_minmax(0,1fr)_64px_44px] items-center gap-1.5 px-1.5'
// 줄 바탕(지수·고른 그룹·마우스 올림)은 줄보다 위아래로 2px씩 낮아 이웃한 바탕 사이에 틈이 보인다(2026-12-30 사용자 결정).
const BAND_CLASS = "relative isolate h-[26px] before:absolute before:inset-x-0 before:inset-y-[2px] before:-z-10 before:rounded before:content-['']"
// 달력 옆에 둘 자리가 없을 때 툴바의 트로피로 여는 월간 누적 창.
export default function CalendarMonthTotals({ disabled, ...props }: MonthTotalsProps & {
  // 그 달을 아직 다 받지 못했으면 누적이 틀리므로 열지 않는다.
  disabled: boolean
}) {
  const { month, depth, days, indexDays, direction } = props
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef<HTMLSpanElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  // 창을 연 채 상승·하락을 바꿔 볼 수 있게 삼각형은 눌러도 닫지 않는다.
  useCloseOnOutside(isOpen, () => setIsOpen(false), [rootRef, popupRef, '[data-calendar-direction]'])
  const isShown = isOpen && !disabled
  const title = monthTotalsTitle(month, direction)
  return (
    <span ref={rootRef} className="relative z-40 flex items-center">
      <button type="button" aria-label="월간 누적 상위 그룹" aria-expanded={isShown} aria-haspopup="dialog" disabled={disabled} onClick={() => setIsOpen(open => !open)} className={`${TOOLBAR_ICON_BUTTON_CLASS} cursor-pointer ${isShown ? 'text-[var(--brand)]' : ''}`}>
        <TrophyIcon strokeWidth={TOOLBAR_ICON_STROKE} className={TOOLBAR_ICON_CLASS} aria-hidden />
      </button>
      {isShown && (
        <ToolbarPopup open triggerRef={rootRef} popupRef={popupRef} ariaLabel={title} className={`right-0 !left-auto max-h-[calc(100dvh-133px)] w-[272px] overflow-y-auto ${POPUP_FRAME_CLASS} p-2.5 text-[13px] font-normal tracking-normal`}>
          <div className="flex items-center justify-between px-1.5 pb-2 text-[14px]">
            <TotalsTitle depth={depth} title={title} />
            <span className="text-[12px] text-ui-muted">{days.length}거래일</span>
          </div>
          <div className={`${ROW_CLASS} mb-[3px] h-[22px] border-b border-ui-border text-[11px] text-ui-muted`}>
            <TotalsColumns />
          </div>
          <TotalsRows {...props} totals={monthTotals(days, direction, indexDays)} rowClass={`${ROW_CLASS} ${BAND_CLASS}`} indexClass="before:bg-[color-mix(in_srgb,var(--ui-popup-accent)_8%,transparent)]" indexNameClass="text-[var(--ui-popup-accent)]" groupClass="rounded border-0 bg-transparent before:transition-colors enabled:hover:before:bg-[var(--ui-popup-row-hover)] focus-visible:before:bg-[var(--ui-popup-row-hover)]" pickedClass="before:bg-[var(--ui-popup-row-hover)]" />
        </ToolbarPopup>
      )}
    </span>
  )
}
