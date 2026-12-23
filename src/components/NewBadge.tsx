import { isNewBadgeVisible } from '@/utils/newBadge'

// 새로 생긴 것 옆의 NEW 배지 — 기한(lastDay, 한국 시각 그날까지)이 지나면 그리지 않는다. 모양은 DEFAULT 페이지 링크 칸의 NEW와 같다.
export const NEW_BADGE_CLASS = 'shrink-0 rounded-[3px] bg-brand-surface px-1.5 py-[2px] text-[10px] font-bold leading-none text-ui-white'

export default function NewBadge({ lastDay, className = '' }: { lastDay: string; className?: string }) {
  if (!isNewBadgeVisible(lastDay)) return null
  return <span className={`${NEW_BADGE_CLASS} ${className}`}>NEW</span>
}
