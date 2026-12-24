import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { HINT_BUBBLE_CLASS } from '@/components/hintBubbleStyle'
import { NotSavedIcon } from '@/components/icons/AppIcons'
import type { SettingsProfile } from '@/utils/settingsSchema'
import { type SettingsPanelSectionId, SECTION_DRAFT_KEYS } from '@/components/settings/settingsSections'
import { useSettingDraftDot } from '@/components/settings/settingsContexts'
import { DANGER_BG_CLASS, DANGER_HOVER_CLASS } from '@/utils/dangerColor'

// 제목 바로 아래에 항상 보이는 한 줄 설명 — 제목만으로 뜻이 안 와닿는 항목을 물음표 없이 이해하게 한다.
// 한 줄(16px) + 위 간격(4px)이라 높이를 20px로 계산해서 index.css의 탭 정렬 값을 맞춘다.
// dimmed: 그 항목의 토글이 꺼져 있을 때 제목 줄만 밝게 두고 설명과 조작부를 함께 옅게 한다(조작부는 호출부가 옅게 한다).
export function SettingDescription({ children, dimmed = false }: { children: ReactNode; dimmed?: boolean }) {
  return <p className={`settings-description mt-1 max-w-full text-xs/4 font-medium text-ui-muted ${dimmed ? 'opacity-35' : ''}`}>{children}</p>
}

// 도움말 말풍선이 설정창 가장자리에서 띄우는 최소 간격.
const HELP_TOOLTIP_MARGIN = 6

// 저장되지 않는 설정 항목의 제목 옆에 붙이는 표시(원에 사선). 올리면 저장되지 않는다고 알려 준다.
export function SettingNotSavedMark({ hint = '저장되지 않습니다.\n새로고침하면 처음으로 돌아갑니다.' }: { hint?: string }) {
  return (
    <span
      role="img"
      aria-label="저장되지 않는 항목"
      data-hint={hint}
      className="ml-1 inline-flex h-4 w-4 shrink-0 items-center justify-center align-middle text-ui-muted"
    >
      <NotSavedIcon aria-hidden="true" strokeWidth={1.8} className="h-3.5 w-3.5" />
    </span>
  )
}

// 말풍선 폭은 가장 긴 줄에 맞춘다(w-max whitespace-pre) — 줄바꿈은 문구마다 \n(문자열) 또는 <br />(JSX)로 직접 정한다. 줄 하나가 설정창(18rem)
// 안에 들어와야 하니 한 줄을 23글자 안쪽으로 쓴다.
export function SettingHelpBubble({ label, description }: { label: string; description: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const tooltipRef = useRef<HTMLSpanElement>(null)
  const [tooltipPosition, setTooltipPosition] = useState({ left: 8, top: 8 })

  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setIsOpen(false)
    }

    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [isOpen])

  useLayoutEffect(() => {
    if (!isOpen) return

    const updatePosition = () => {
      const anchor = buttonRef.current?.getBoundingClientRect()
      const tooltip = tooltipRef.current?.getBoundingClientRect()
      if (!anchor || !tooltip) return

      // 설정창 밖으로 나가지 않게 가둔다 — 아이콘 왼쪽 끝에 맞추되 설정창 오른쪽에 걸리면 안쪽으로 밀고, 아래에 자리가 모자라면 아이콘 위로 뒤집는다.
      const sidebar = buttonRef.current?.closest('[data-settings-panel]')?.getBoundingClientRect()
      const bounds = sidebar ?? { left: 0, right: window.innerWidth, top: 0, bottom: window.innerHeight }
      const margin = HELP_TOOLTIP_MARGIN
      const left = Math.max(bounds.left + margin, Math.min(anchor.left, bounds.right - tooltip.width - margin))
      let top = anchor.bottom + 4
      if (top + tooltip.height > bounds.bottom - margin) {
        const above = anchor.top - tooltip.height - 4
        top = above >= bounds.top + margin ? above : Math.max(bounds.top + margin, bounds.bottom - tooltip.height - margin)
      }
      setTooltipPosition({ left, top })
    }

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [isOpen])

  return (
    <>
    <span className="relative ml-1 inline-flex shrink-0 align-middle">
      <button
        ref={buttonRef}
        type="button"
        aria-label={`${label} 설명`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(open => !open)}
        onBlur={event => {
          if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) setIsOpen(false)
        }}
        className="inline-flex h-4 w-4 items-center justify-center border-0 bg-transparent p-0 text-ui-muted hover:text-brand focus-visible:text-brand focus-visible:outline focus-visible:outline-1"
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="8" cy="8" r="6.35" />
          <path d="M6.25 6.05a1.85 1.85 0 1 1 3.55.78c-.48.86-1.8 1.06-1.8 2.52" />
          <circle cx="8" cy="11.75" r="0.55" fill="currentColor" stroke="none" />
        </svg>
      </button>
      {isOpen && createPortal(
        <span
          ref={tooltipRef}
          role="tooltip"
          style={{ position: 'fixed', left: tooltipPosition.left, top: tooltipPosition.top }}
          className={`z-50 w-max whitespace-pre ${HINT_BUBBLE_CLASS}`}
        >
          {description}
        </span>,
        document.body,
      )}
    </span>
    </>
  )
}

// 탭 아이콘 우상단의 저장 안 한 변경 점. 어느 탭을 고쳤는지 찾을 수 있게 한다.
export function SettingTabDot({ sectionId, profile, dotsEnabled, keyMap }: { sectionId: SettingsPanelSectionId; profile: SettingsProfile | null; dotsEnabled: boolean; keyMap: Readonly<Record<string, string>> | null }) {
  const hasDraft = useSettingDraftDot(SECTION_DRAFT_KEYS[sectionId] ?? [], { profile, dotsEnabled, keyMap })
  if (!hasDraft) return null
  return (
    <>
      <span aria-hidden="true" className="absolute -right-[3px] -top-[1px] h-1.5 w-1.5 rounded-full bg-brand" />
      <span className="sr-only">, 저장하지 않은 변경 있음</span>
    </>
  )
}

export function SettingChangeDot({ draftKeys }: { draftKeys: readonly string[] }) {
  if (!useSettingDraftDot(draftKeys)) return null
  return (
    <>
      <span aria-hidden="true" className="ml-[2px] inline-block h-1 w-1 shrink-0 translate-y-[3px] rounded-full bg-brand align-top" />
      <span className="sr-only">, 저장하지 않은 변경 있음</span>
    </>
  )
}

// 관리자·SECTOR·STOCK·GRAPH·공통 설정 탭 항목의 제목. 번호는 CSS(settings-plain-title)가 붙인다. dimmed: 제목 줄의 스위치가 꺼져 있을 때.
export function SettingPlainTitle({ children, dimmed = false, draftKeys }: { children: string; dimmed?: boolean; draftKeys?: readonly string[] }) {
  return <h2 className={`settings-plain-title m-0 text-[15px] font-medium leading-[22px] ${dimmed ? 'text-ui-muted' : 'text-ui-white'}`}>{children}{draftKeys && <SettingChangeDot draftKeys={draftKeys} />}</h2>
}

// 항목 하나의 180px 자리. 내용을 표가 넣어 주는 화면(STOCK·SECTOR·MEMBER)은 이 자리만 먼저 만들고 SettingItemBody를 옮겨 그린다.
export function SettingItemFrame({ ref, children }: { ref?: Ref<HTMLDivElement>; children?: ReactNode }) {
  return <div ref={ref} className="settings-ops-item text-sm">{children}</div>
}

interface SettingItemProps {
  title: string
  description: string
  // 제목 바로 옆에 붙는 표시(저장 안 됨 표시, 도움말).
  titleMark?: ReactNode
  // 제목 줄 오른쪽 끝의 스위치.
  titleRight?: ReactNode
  dimmed?: boolean
  // 조작부 묶음. settings-control-inset을 가진 요소여야 남은 공간의 세로 중간에 놓인다.
  children: ReactNode
}

// 제목 → 설명 → 조작부. 제목·설명의 글자와 간격은 여기서만 정하고 화면마다 따로 적지 않는다(2026-12-24 사용자 결정).
export function SettingItemBody({ title, description, titleMark, titleRight, dimmed = false, children }: SettingItemProps) {
  return (
    <div className="settings-form-control">
      <div className="flex max-w-full items-center justify-between">
        <div className="flex min-w-0 items-center">
          <SettingPlainTitle dimmed={dimmed}>{title}</SettingPlainTitle>
          {titleMark}
        </div>
        {titleRight}
      </div>
      <SettingDescription dimmed={dimmed}>{description}</SettingDescription>
      {children}
    </div>
  )
}

export function SettingItem(props: SettingItemProps) {
  return <SettingItemFrame><SettingItemBody {...props} /></SettingItemFrame>
}

const BUTTON_TONE_CLASS = {
  plain: 'settings-chip-hover bg-ui-control disabled:opacity-35',
  brand: 'settings-chip-hover bg-brand-surface focus-visible:bg-brand-surface-hover disabled:opacity-35',
  danger: `${DANGER_BG_CLASS} ${DANGER_HOVER_CLASS} transition-[filter,opacity] disabled:opacity-70`,
} as const

// 설정 항목의 실행 버튼(높이 25px, 글자 13px, 모서리 4px). 눌림은 받되 지금 쓸 수 없는 버튼은 aria-disabled로 준다. 하나를 고르는 버튼 묶음은 SettingsSegmentedControl을 쓴다.
export function SettingButton({ tone = 'plain', className = '', 'aria-disabled': ariaDisabled, ...rest }: Omit<ComponentProps<'button'>, 'type'> & { tone?: keyof typeof BUTTON_TONE_CLASS }) {
  const toneClass = ariaDisabled ? 'cursor-not-allowed bg-ui-control opacity-35' : BUTTON_TONE_CLASS[tone]
  return <button type="button" aria-disabled={ariaDisabled} className={`flex h-[25px] w-full items-center justify-center gap-1 whitespace-nowrap rounded-[4px] border-0 px-1.5 text-[13px] leading-[1.3] font-medium text-ui-white disabled:cursor-not-allowed ${toneClass} ${className}`} {...rest} />
}

// 항목 제목. 번호는 CSS 자동 카운터(settings-section-num)가 그린다.
export function SettingTitle({ className = '', draftKeys, children }: { className?: string; help?: boolean; draftKeys?: readonly string[]; children: string }) {
  return (
    <>
      <span className={`settings-section-num ${className}`}>{children}{draftKeys && <SettingChangeDot draftKeys={draftKeys} />}</span>
    </>
  )
}
