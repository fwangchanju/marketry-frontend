import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { TOOLBAR_ICON_BUTTON_CLASS, TOOLBAR_ICON_CLASS, TOOLBAR_ICON_STROKE } from '@/components/toolbarIconButton'
import { CheckIcon, CloseIcon, LinkIcon } from '@/components/icons/AppIcons'
import { SECTOR_TAG_COLORS } from '@/utils/sectorTags'
import NewBadge from '@/components/NewBadge'
import { MOBILE_POPUP_BACKDROP_CLASS, MOBILE_POPUP_Z_CLASS, mobilePopupTopBelowHeader } from '@/utils/mobilePopupScale'
import { swallowNextClick } from '@/utils/swallowNextClick'

// 지도 링크 편집(2026-12-23 사용자 결정) — 툴바의 링크 아이콘으로 열고, 다섯 색과 "없음" 줄에 지금 붙은 그룹을 모두 보여 준다.
// 그룹을 먼저 고른 뒤 색(원 + 이름)을 누르면 그 색으로 옮긴다. 바꾸는 즉시 저장되고 팝업은 열린 채로 뒤 지도가 자리를 바꾼다.
// 업종 우클릭 팝업 아래의 옛 링크 줄은 이 팝업으로 옮기며 뺐다.

export interface SectorLinkGroup {
  id: number
  name: string
}

interface ButtonProps {
  isOpen: boolean
  onToggle: () => void
  buttonRef: RefObject<HTMLButtonElement | null>
}

// PC 툴바 — 하루 재생·돋보기와 같은 규격. 공유 이미지에는 담지 않는다(툴바 아이콘 규칙).
export function SectorLinkToolbarButton({ isOpen, onToggle, buttonRef }: ButtonProps) {
  return (
    <span data-capture-ignore className="relative flex shrink-0">
      <button ref={buttonRef} type="button" aria-label="링크" aria-haspopup="dialog" aria-expanded={isOpen} onClick={onToggle} className={`${TOOLBAR_ICON_BUTTON_CLASS} ${isOpen ? 'text-[var(--brand)]' : 'text-ui-text'}`}>
        <LinkIcon strokeWidth={TOOLBAR_ICON_STROKE} className={TOOLBAR_ICON_CLASS} aria-hidden="true" />
      </button>
      {/* 새 기능 표시는 2주 동안만(2026-12-23 사용자 결정). 아이콘 왼쪽 위 모서리에 걸쳐 두고 누름은 막지 않는다. */}
      <NewBadge lastDay="2027-01-06" className="pointer-events-none absolute -left-[14px] -top-[4px] z-[1] !px-1 !text-[9px]" />
    </span>
  )
}

// MOBILE 상단 줄 — 돋보기와 같은 크기·선 굵기.
export function SectorLinkMobileButton({ isOpen, onToggle, buttonRef }: ButtonProps) {
  return (
    <button ref={buttonRef} type="button" aria-label="링크" aria-haspopup="dialog" aria-expanded={isOpen} onClick={onToggle} className={`flex h-[44px] w-[40px] items-center justify-center border-0 bg-transparent p-0 ${isOpen ? 'text-[var(--brand)]' : 'text-ui-text'}`}>
      <LinkIcon strokeWidth={1.4} className="h-[22px] w-[22px]" aria-hidden="true" />
    </button>
  )
}

const COLOR_BUTTON_CLASS = 'flex w-[62px] shrink-0 items-center gap-1.5 rounded-md border-0 bg-transparent px-1 py-0.5 text-left text-[14px] font-bold text-ui-background outline-none enabled:cursor-pointer enabled:hover:bg-black/[.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ui-background)] disabled:cursor-default'
const CHIP_CLASS = 'inline-flex h-6 cursor-pointer items-center gap-[3px] rounded-full border-[1.5px] px-2 text-[13px] text-ui-background outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ui-background)]'

export default function SectorLinkEditor({ groups, tagOf, onSetTag, showIcon, onToggleIcon, isMobile, onClose, triggerRef }: {
  // 지도 첫 화면의 대분류(시가총액 큰 순).
  groups: readonly SectorLinkGroup[]
  tagOf: (id: number) => number | null
  onSetTag: (id: number, tag: number | null) => void
  // 그룹명 앞 링크 아이콘 켜기·끄기(2026-12-23 사용자 결정, 다른 지도 표시 설정처럼 저장한다).
  showIcon: boolean
  onToggleIcon: () => void
  isMobile: boolean
  onClose: () => void
  triggerRef: RefObject<HTMLButtonElement | null>
}) {
  const popupRef = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState<number | null>(null)
  // PC는 버튼 바로 아래 오른쪽 끝에 맞추고, MOBILE은 상단 줄 바로 아래 가운데(MOBILE 팝업 규칙 4번).
  const [position, setPosition] = useState<{ top: number; right: number }>({ top: 0, right: 0 })
  useLayoutEffect(() => {
    const trigger = triggerRef.current
    if (isMobile) {
      setPosition({ top: mobilePopupTopBelowHeader(trigger), right: 0 })
      return
    }
    const rect = trigger?.getBoundingClientRect()
    if (rect) setPosition({ top: rect.bottom + 6, right: Math.max(8, window.innerWidth - rect.right) })
  }, [isMobile, triggerRef])

  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (popupRef.current?.contains(target) || triggerRef.current?.contains(target)) return
      if (isMobile) swallowNextClick()
      onClose()
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [isMobile, onClose, triggerRef])

  const move = (tag: number | null) => {
    if (selected === null) return
    onSetTag(selected, tag)
    setSelected(null)
  }
  const selectedTag = selected === null ? undefined : tagOf(selected)
  const rows: { tag: number | null; name: string; color: string | null }[] = [
    ...SECTOR_TAG_COLORS.map(({ name, color }, tag) => ({ tag, name, color })),
    { tag: null, name: '없음', color: null },
  ]

  const panel = (
    <div
      ref={popupRef}
      role="dialog"
      aria-label="링크"
      data-capture-ignore
      onKeyDown={event => {
        if (event.key !== 'Escape') return
        event.stopPropagation()
        onClose()
        triggerRef.current?.focus()
      }}
      className={`fixed select-none rounded-[9px] bg-ui-popup px-2.5 pb-2.5 pt-2 text-ui-background shadow-2xl ${isMobile ? `inset-x-3 ${MOBILE_POPUP_Z_CLASS}` : 'z-[9999] w-[380px] max-w-[calc(100vw-16px)]'}`}
      style={isMobile ? { top: position.top } : { top: position.top, right: position.right }}
    >
      <div className="flex items-center gap-2 border-b border-[var(--ui-popup-border)] px-0.5 pb-1.5">
        <LinkIcon strokeWidth={2} className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="text-base font-bold">링크</span>
        <span className="min-w-0 flex-1 truncate text-xs text-[var(--ui-popup-muted)]">컬러가 비슷한 그룹을 가까이 모으기</span>
        <button type="button" aria-label="닫기" onClick={() => { onClose(); triggerRef.current?.focus() }} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-0 bg-transparent p-0 text-ui-background hover:bg-black/[.08]">
          <CloseIcon className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {rows.map(row => {
        const members = groups.filter(group => tagOf(group.id) === row.tag)
        const canMove = selected !== null && selectedTag !== row.tag
        return (
          <div key={row.name} className="flex items-start gap-2 border-b border-black/[.08] px-0.5 py-1.5">
            <button type="button" disabled={!canMove} onClick={() => move(row.tag)} aria-label={selected === null ? row.name : `${groups.find(group => group.id === selected)?.name ?? ''} ${row.name}(으)로 옮기기`} className={COLOR_BUTTON_CLASS}>
              <span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 rounded-full" style={row.color ? { backgroundColor: row.color } : { boxShadow: 'inset 0 0 0 1px var(--ui-muted)' }} />
              {row.name}
            </button>
            <div className="flex min-h-6 min-w-0 flex-1 flex-wrap items-center gap-1">
              {members.length === 0 && <span className="text-[13px] text-[var(--ui-popup-muted)]">비어 있음</span>}
              {members.map(group => {
                const isSelected = selected === group.id
                return (
                  <button key={group.id} type="button" aria-pressed={isSelected} onClick={() => setSelected(isSelected ? null : group.id)} className={`${CHIP_CLASS} ${isSelected ? 'border-ui-background bg-white font-bold' : 'border-transparent bg-black/[.07] hover:bg-black/[.12]'}`}>
                    {isSelected && <CheckIcon aria-hidden="true" className="h-[11px] w-[11px]" strokeWidth={3.5} />}
                    {group.name}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
      <div className="mt-2 flex items-center justify-between gap-2 px-1">
        <span className="min-w-0 text-xs text-[var(--ui-popup-muted)]">먼저, 그룹을 선택한 뒤 컬러를 선택하세요.</span>
        <span className="flex shrink-0 items-center gap-1.5 text-xs font-bold">
          그룹명 앞 아이콘
          <button type="button" role="switch" aria-checked={showIcon} aria-label="그룹명 앞 아이콘" onClick={onToggleIcon} className={`relative h-3.5 w-[26px] shrink-0 appearance-none rounded-full border-0 p-0 ${showIcon ? 'bg-brand-surface' : 'bg-ui-control'}`}>
            <span className={`absolute top-1/2 left-[2px] h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-ui-white ${showIcon ? 'translate-x-3' : 'opacity-70'}`} />
          </button>
        </span>
      </div>
    </div>
  )
  return createPortal(isMobile ? <><div aria-hidden="true" className={MOBILE_POPUP_BACKDROP_CLASS} />{panel}</> : panel, document.body)
}
