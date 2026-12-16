import type { ReactNode } from 'react'
import DisclaimerNotice from '@/components/DisclaimerNotice'

// 모든 페이지에서 면책 문구와 링크를 동일한 28px 하단 줄에 배치한다. 스크린샷에는 이 줄을 담지 않는다(screenshotScale).
export default function DisclaimerFooter({ rightContent }: { rightContent?: ReactNode }) {
  return (
    <div data-capture-exclude-footer className="@container flex h-7 shrink-0 items-end justify-between gap-3">
      <div className="flex h-7 min-w-0 items-end">
        <DisclaimerNotice />
      </div>
      {rightContent}
    </div>
  )
}
