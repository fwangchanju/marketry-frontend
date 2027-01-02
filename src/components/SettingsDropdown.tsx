import { useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { usePopupPosition } from '@/hooks/usePopupPosition'
import { ChevronDownIcon } from '@/components/icons/AppIcons'
import { DROPDOWN_GAP_PX, DROPDOWN_PANEL_CLASS } from '@/components/dropdownStyle'

// 설정창 드롭박스 — (badge를 주면 왼쪽에 지도 업종 헤더 모양 배지가 붙는다) 고른 값이 한 줄로 보이는 28px 버튼이고, 누르면 같은 폭의 목록이 펼쳐진다.
// 목록은 변경 내역 목록과 같은 모양(fixed 위치·var(--ui-panel) 바탕·회색 테두리)이고, 고른 값은 목록에서 뺀다(지금 값은 닫힌 버튼에 보이므로 나머지 선택지만 보여 준다).

const ROW_HEIGHT = 25
// 열린 목록 행은 다른 선택 팝업과 같은 조작 높이를 쓴다.
const MENU_ROW_HEIGHT = 25
// compact는 설명 글자(12px/16px) 줄 높이에 맞춘 18px.
const COMPACT_HEIGHT = 18
const COMPACT_ROW_HEIGHT = 25

interface Option<K extends string> {
  key: K
  label: string
  // 목록에는 보이지만 고를 수 없다 — hint가 있으면 마우스를 올릴 때 이유를 보여 준다.
  disabled?: boolean
  hint?: string
}

interface Props<K extends string> {
  options: Option<K>[]
  value: K
  onChange: (key: K) => void
  ariaLabel: string
  disabled?: boolean
  // 버튼 왼쪽에 지도 업종 헤더와 같은 배지로 붙는 이름.
  badge?: string
  // 설명 글자 줄 높이에 맞춘 작은 크기(개수 선택처럼 한 줄 옆에 붙는 용도).
  compact?: boolean
  // 꺾쇠를 단색 청록으로 그린다.
  brandChevron?: boolean
  // 작은 입력 그룹 안에서 기본 선택 화살표를 쓴다.
  smallChevron?: boolean
  centerLabel?: boolean
  className?: string
}

export default function SettingsDropdown<K extends string>({ options, value, onChange, ariaLabel, disabled = false, badge, compact = false, brandChevron = false, smallChevron = false, centerLabel = false, className = '' }: Props<K>) {
  const [isOpen, setIsOpen] = useState(false)
  // 닫힌 버튼의 배지 폭 — 열린 목록의 글자를 고른 값 글자(배지 오른쪽)와 같은 세로줄에 맞추는 데 쓴다.
  const [badgeWidth, setBadgeWidth] = useState(0)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const badgeRef = useRef<HTMLSpanElement>(null)
  const position = usePopupPosition(isOpen, setIsOpen, triggerRef, popupRef, undefined, 0.8, false)
  const selected = options.find(option => option.key === value)
  const listIndent = badge ? badgeWidth + 2.5 : 0
  const textPadLeft = badge ? Math.max(4, badgeWidth + 12.5 - listIndent - 1) : undefined

  return (
    <div className={className}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => {
          // 목록은 배지 오른쪽 끝(배지 폭 + 왼쪽 여백 2.5)에서 시작하고(직각, 회색 테두리), 글자는 버튼의 고른 값 글자와 같은 세로줄에 놓인다(배지 폭 + 12.5).
          setBadgeWidth(badgeRef.current ? badgeRef.current.offsetWidth : 0)
          setIsOpen(open => !open)
        }}
        className={`flex w-full items-center justify-between rounded-[4px] border-0 bg-ui-control ${badge ? 'pl-[2.5px] pr-2.5' : compact ? 'pl-1.5 pr-1' : 'px-2.5'} text-left ${compact ? 'text-xs' : 'text-[13px]'} font-medium text-ui-white disabled:cursor-not-allowed`}
        style={{ height: compact ? COMPACT_HEIGHT : ROW_HEIGHT }}
      >
        {badge && <span ref={badgeRef} className="whitespace-nowrap rounded-[4px] bg-ui-panel px-1.5 text-[12px] font-bold leading-[20px] text-ui-white">{badge}</span>}
        <span className={`truncate ${badge ? 'ml-2.5 mr-auto' : ''} ${centerLabel ? 'min-w-0 flex-1 text-center' : ''}`}>{selected?.label}</span>
        {brandChevron ? (
          <ChevronDownIcon strokeWidth={3} className={`${compact ? 'h-3 w-3' : 'h-[18px] w-[18px]'} shrink-0 text-brand transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        ) : (
          <ChevronDownIcon strokeWidth={smallChevron ? 2 : 3.5} className={`${smallChevron ? 'h-3 w-3 text-ui-muted' : compact ? 'h-3 w-3 text-brand' : 'h-[18px] w-[18px] text-brand'} shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        )}
      </button>
      {isOpen && position && createPortal(
        <div
          ref={popupRef}
          role="listbox"
          aria-label={ariaLabel}
          style={{
            position: 'fixed',
            top: position.top + (position.openUpward ? -DROPDOWN_GAP_PX : DROPDOWN_GAP_PX),
            left: position.left + listIndent,
            width: position.width - listIndent,
            transform: position.openUpward ? 'translateY(-100%)' : undefined,
            '--accent': 'var(--panel-gray)',
          } as CSSProperties}
          className={`z-50 overflow-hidden ${DROPDOWN_PANEL_CLASS}`}
          onClick={e => e.stopPropagation()}
        >
          {options.filter(option => option.key !== value).map(option => (
            <button
              key={option.key}
              type="button"
              role="option"
              aria-selected={option.key === value}
              aria-disabled={option.disabled || undefined}
              data-hint={option.disabled ? option.hint : undefined}
              onClick={() => {
                if (option.disabled) return
                onChange(option.key)
                setIsOpen(false)
              }}
              className={`${option.disabled ? 'cursor-not-allowed bg-ui-control text-ui-muted settings-locked' : 'bg-transparent text-ui-white transition-colors hover:bg-[var(--ui-popup-row-hover)] focus-visible:bg-[var(--ui-popup-row-hover)]'} flex w-full items-center justify-between rounded-none border-0 py-0 ${compact ? 'pl-1.5 pr-1 text-xs' : 'px-3 text-[13px]'} text-left font-medium focus-visible:outline-none`}
              style={{ height: compact ? COMPACT_ROW_HEIGHT : MENU_ROW_HEIGHT, ...(textPadLeft !== undefined ? { paddingLeft: textPadLeft } : {}) }}
            >
              <span className={`truncate ${centerLabel ? 'min-w-0 flex-1 text-center' : ''}`}>{option.label}</span>
              {centerLabel && <span aria-hidden="true" className={`${compact ? 'h-3 w-3' : 'h-[18px] w-[18px]'} shrink-0`} />}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  )
}
