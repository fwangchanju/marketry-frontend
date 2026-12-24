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
