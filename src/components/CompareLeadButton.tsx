import { TOOLBAR_ICON_BUTTON_CLASS, TOOLBAR_ICON_CLASS, TOOLBAR_ICON_IDLE_CLASS } from '@/components/toolbarIconButton'
import type { UsaLead } from '@/utils/compareUsaDay'

const SUN_RAYS = 'M2.7 0H3.8M1.91 1.91L2.69 2.69M0 2.7V3.8M-1.91 1.91L-2.69 2.69M-2.7 0H-3.8M-1.91 -1.91L-2.69 -2.69M0 -2.7V-3.8M1.91 -1.91L2.69 -2.69'
const LEFT = 'translate(4.3 8.5)'
const RIGHT = 'translate(19.7 8.5)'

// COMPARE 툴바의 미국 장 바꾸기 — 지구본 위 점선 아치의 양 끝에 해와 달이 있다(2026-12-24 사용자 결정, 글자·툴팁 없음).
// 한국 시간으로 미국 장은 밤이라 달이 미국이고, 달 자리가 표의 미국 칸 자리와 같다: 왼쪽은 이전 거래일(맨 앞), 오른쪽은 같은 날짜(맨 뒤).
export default function CompareLeadButton({ lead, onToggle }: { lead: UsaLead; onToggle: () => void }) {
  const isPrevious = lead === 'previous'
  return (
    <button type="button" data-compare-lead={lead} aria-label="미국 거래일 바꾸기" onClick={onToggle} className={`${TOOLBAR_ICON_BUTTON_CLASS} cursor-pointer ${TOOLBAR_ICON_IDLE_CLASS}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" className={TOOLBAR_ICON_CLASS} aria-hidden="true">
        <g transform={isPrevious ? RIGHT : LEFT}>
          <circle r={1.5} fill="currentColor" stroke="none" />
          <path strokeWidth={0.9} d={SUN_RAYS} />
        </g>
        <g transform={isPrevious ? LEFT : RIGHT}>
          <path transform="scale(.36) translate(-12 -12)" fill="var(--brand)" stroke="none" d="M21.5 13.5A9.7 9.7 0 1 1 10.5 2.5 8 8 0 0 0 21.5 13.5z" />
        </g>
        <g fill="currentColor" stroke="none">
          <circle cx={8.5} cy={4.34} r={0.75} />
          <circle cx={12} cy={3.6} r={0.75} />
          <circle cx={15.5} cy={4.34} r={0.75} />
        </g>
        <circle cx={12} cy={16} r={5} />
        <path strokeWidth={0.85} d="M7 16h10M12 11c1.7 1.4 2.2 3.2 2.2 5s-.5 3.6-2.2 5c-1.7-1.4-2.2-3.2-2.2-5s.5-3.6 2.2-5z" />
      </svg>
    </button>
  )
}
