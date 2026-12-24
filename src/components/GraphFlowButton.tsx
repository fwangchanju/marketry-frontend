import { FlowIcon } from '@/components/icons/AppIcons'
import { TOOLBAR_ICON_BUTTON_CLASS, TOOLBAR_ICON_CLASS, TOOLBAR_ICON_STROKE } from '@/components/toolbarIconButton'

// GRAPH 툴바의 막대 ↔ 하루 흐름 선 바꾸기. 선을 보는 동안 청록이다.
export default function GraphFlowButton({ isOn, onToggle }: { isOn: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-label="선 그래프" aria-pressed={isOn} onClick={onToggle} className={`${TOOLBAR_ICON_BUTTON_CLASS} ${isOn ? 'text-[var(--brand)]' : 'text-ui-text'}`}>
      <FlowIcon strokeWidth={TOOLBAR_ICON_STROKE} className={TOOLBAR_ICON_CLASS} aria-hidden="true" />
    </button>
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
