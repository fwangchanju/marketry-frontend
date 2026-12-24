import { GroupViewIcon } from '@/components/icons/AppIcons'
import { TOOLBAR_ICON_BUTTON_CLASS, TOOLBAR_ICON_CLASS, TOOLBAR_ICON_STROKE } from '@/components/toolbarIconButton'

// MAP 툴바의 그룹 보기 켜기·끄기. 켜져 있는 동안 청록이다. 링크 아이콘 왼쪽 위에 걸친 NEW 표시와 겹치지 않게 링크 오른쪽에 둔다.
export default function MapGroupViewButton({ isOn, onToggle }: { isOn: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-label="그룹 보기" aria-pressed={isOn} onClick={onToggle} className={`${TOOLBAR_ICON_BUTTON_CLASS} ${isOn ? 'text-[var(--brand)]' : 'text-ui-text'}`}>
      <GroupViewIcon strokeWidth={TOOLBAR_ICON_STROKE} className={TOOLBAR_ICON_CLASS} aria-hidden="true" />
    </button>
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
