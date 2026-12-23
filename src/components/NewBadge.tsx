import { isNewBadgeVisible } from '@/utils/newBadge'

// 새로 생긴 것 옆의 NEW 배지 — 기한(lastDay, 한국 시각 그날까지)이 지나면 그리지 않는다. 모양은 DEFAULT 페이지 링크 칸의 NEW와 같다.
export const NEW_BADGE_CLASS = 'shrink-0 rounded-[3px] bg-brand-surface px-1.5 py-[2px] text-[10px] font-bold leading-none text-ui-white'
// 글자 줄의 위아래 자리는 컴퓨터마다 글꼴 높이를 다르게 반올림해 윈도우에서 위로 치우쳤다(2026-12-23 사용자 제보). 글자 밑선을 직접 정해 대문자 높이(0.71em)가 배지 가운데에 오게 한다.
const TEXT_WIDTH_EM = 2.3
const BASELINE_EM = 0.855

export default function NewBadge({ lastDay, className = '' }: { lastDay: string; className?: string }) {
  if (!isNewBadgeVisible(lastDay)) return null
  return (
    <span className={`inline-flex ${NEW_BADGE_CLASS} ${className}`}>
      <svg role="img" aria-label="NEW" style={{ width: `${TEXT_WIDTH_EM}em`, height: '1em', overflow: 'visible' }}>
        <text x="50%" y={`${BASELINE_EM}em`} textAnchor="middle" fill="currentColor">NEW</text>
      </svg>
    </span>
  )
}
