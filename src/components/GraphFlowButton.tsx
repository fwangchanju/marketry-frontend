import NewBadge from '@/components/NewBadge'
import { FlowIcon } from '@/components/icons/AppIcons'
import { useOffHoverMute } from '@/hooks/useOffHoverMute'
import { TOOLBAR_ICON_BUTTON_CLASS, TOOLBAR_ICON_CLASS, TOOLBAR_ICON_IDLE_CLASS, TOOLBAR_ICON_STROKE } from '@/components/toolbarIconButton'

// GRAPH·COMPARE·COUNTRY 툴바의 막대 ↔ 하루 흐름 선 바꾸기. 선을 보는 동안 청록이다. NEW는 GRAPH에만 붙인다.
export default function GraphFlowButton({ isOn, onToggle, showNew = false }: { isOn: boolean; onToggle: () => void; showNew?: boolean }) {
  const hoverMute = useOffHoverMute(isOn)
  return (
    <span data-capture-ignore className="relative flex shrink-0">
      <button type="button" aria-label="선 그래프" aria-pressed={isOn} {...hoverMute} onClick={onToggle} className={`${TOOLBAR_ICON_BUTTON_CLASS} ${isOn ? 'text-[var(--brand)]' : TOOLBAR_ICON_IDLE_CLASS}`}>
        <FlowIcon strokeWidth={TOOLBAR_ICON_STROKE} className={TOOLBAR_ICON_CLASS} aria-hidden="true" />
      </button>
      {/* 새 기능 표시는 2주 동안만, MAP의 그룹 보기 아이콘과 같은 자리·크기다(2026-12-25 사용자 요청). */}
      {showNew && <NewBadge lastDay="2027-01-25" size="small" className="pointer-events-none absolute -left-[10px] -top-[2px] z-[1]" />}
    </span>
  )
}

// MOBILE 상단 줄의 같은 버튼 — MAP의 그룹 보기와 같은 자리·크기로 둔다.
export function GraphFlowMobileButton({ isOn, onToggle }: { isOn: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-label="선 그래프" aria-pressed={isOn} onClick={onToggle} className={`flex h-[44px] w-[40px] items-center justify-center border-0 bg-transparent p-0 ${isOn ? 'text-[var(--brand)]' : 'text-ui-text'}`}>
      <FlowIcon strokeWidth={1.4} className="h-[22px] w-[22px]" aria-hidden="true" />
    </button>
  )
}
