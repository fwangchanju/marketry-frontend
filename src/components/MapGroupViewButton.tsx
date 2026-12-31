import NewBadge from '@/components/NewBadge'
import { GroupViewIcon } from '@/components/icons/AppIcons'
import { useOffHoverMute } from '@/hooks/useOffHoverMute'
import { TOOLBAR_ICON_BUTTON_CLASS, TOOLBAR_ICON_CLASS, TOOLBAR_ICON_IDLE_CLASS, TOOLBAR_ICON_STROKE } from '@/components/toolbarIconButton'

// MAP 툴바의 그룹 보기 켜기·끄기. 켜져 있는 동안 청록이다. 등락 방향 아이콘 왼쪽에 둔다.
export default function MapGroupViewButton({ isOn, onToggle }: { isOn: boolean; onToggle: () => void }) {
  const hoverMute = useOffHoverMute(isOn)
  return (
    <span data-capture-ignore className="relative flex shrink-0">
      <button type="button" aria-label="그룹 보기" aria-pressed={isOn} {...hoverMute} onClick={onToggle} className={`${TOOLBAR_ICON_BUTTON_CLASS} ${isOn ? 'text-[var(--brand)]' : TOOLBAR_ICON_IDLE_CLASS}`}>
        <GroupViewIcon strokeWidth={TOOLBAR_ICON_STROKE} className={TOOLBAR_ICON_CLASS} aria-hidden="true" />
      </button>
      {/* 새 기능 표시는 한 달 동안만(2026-12-25 사용자 요청). 아이콘 왼쪽 위 모서리에 걸쳐 두고 누름은 막지 않는다. */}
      <NewBadge lastDay="2027-01-25" size="small" className="pointer-events-none absolute -left-[10px] -top-[2px] z-[1]" />
    </span>
  )
}

// MOBILE 상단 줄의 같은 버튼 — 돋보기 왼쪽에 같은 크기로 둔다.
export function MapGroupViewMobileButton({ isOn, onToggle }: { isOn: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-label="그룹 보기" aria-pressed={isOn} onClick={onToggle} className={`flex h-[44px] w-[40px] items-center justify-center border-0 bg-transparent p-0 ${isOn ? 'text-[var(--brand)]' : 'text-ui-text'}`}>
      <GroupViewIcon strokeWidth={1.4} className="h-[22px] w-[22px]" aria-hidden="true" />
    </button>
  )
}
