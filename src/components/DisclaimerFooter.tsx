import type { ReactNode } from 'react'
import DisclaimerNotice from '@/components/DisclaimerNotice'

// 모든 페이지에서 면책 문구와 링크를 같은 하단 줄에 배치한다. 지도와의 사이는 구분선(--divider)이고, 줄 아래는 본문 줄의 바닥 구분선이다.
// 줄 높이는 20px로 고정한다. 오른쪽에 무엇을 넣든(범례·쪽 넘김) 이 안에 맞춰야 본문 바닥 위치가 화면마다 같다.
// 스크린샷에는 이 줄을 담지 않는다(screenshotScale).
export default function DisclaimerFooter({ rightContent }: { rightContent?: ReactNode }) {
  return (
    <div data-capture-exclude-footer className="@container mt-(--divider) flex h-5 shrink-0 items-end justify-between gap-3">
      <div className="flex min-w-0 items-end">
        <DisclaimerNotice />
      </div>
      {rightContent}
    </div>
  )
}
