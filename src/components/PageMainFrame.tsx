import type { ReactNode } from 'react'
import ScrollArea from '@/components/ScrollArea'

// 신설 정보·계정 페이지 본문 공통 테두리. 툴바 바로 아래에서 시작해 지도·그래프 본문과 같이
// 하단 정보줄 컨테이너 시작점에서 끝난다. 면책 문구 글자와는 4px 떨어진다.
// heading: 제목·1줄 설명·구분선 블록. 본문 위에 고정하고 그 아래만 스크롤한다. 2026-10-28에는 설명이 길어
// 고정 머리가 높아서 뺐고, 2026-12-13 모든 페이지 설명을 1줄로 맞춘 뒤 모든 페이지에 다시 고정했다.
export default function PageMainFrame({ children, className = '', scrollable = true, heading, borderless = false }: { children: ReactNode; className?: string; scrollable?: boolean; heading?: ReactNode; borderless?: boolean }) {
  const hasHeading = heading !== undefined
  return (
    // main-settings-row가 이미 좌우 4px 여백을 만든다. 여기서 다시 px-4를 주면 SOURCE
    // 외곽선이 본문 안쪽으로 16px 더 밀리므로, 테두리는 메인 영역 가장자리에서 바로 시작한다.
    <div className="min-h-0 flex-1">
      <div data-page-main-frame className={`${hasHeading ? 'flex h-full min-h-0 flex-col overflow-hidden' : scrollable ? 'page-main-scroll h-full overflow-y-auto' : 'flex h-full min-h-0 flex-col overflow-hidden'} border ${borderless ? 'border-transparent' : 'border-ui-border'} bg-ui-background ${className}`}>
        {hasHeading ? (
          <>
            <div className="min-w-0 shrink-0 px-6 pt-6">{heading}</div>
            <ScrollArea overlay scrollLabel="본문" className="min-h-0 min-w-0 flex-1">
              <div className="min-w-0 px-6 pt-7 pb-6">{children}</div>
            </ScrollArea>
          </>
        ) : children}
      </div>
    </div>
  )
}
