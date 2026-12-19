import type { ReactNode } from 'react'

// 툴바의 시간대·합산 슬롯 폭. 한국 툴바(가장 많은 배지)를 기준으로 모든 시장이 같은 자리를 쓰도록 고정한다.
export const TOOLBAR_SESSION_SLOT_WIDTH = 116

// 툴바 — 메인 영역 맨 윗줄. 왼쪽에는 드롭다운·기준 날짜·기준 시각·거래 세션을, 오른쪽 끝에는 분류 배지를 둔다.
// 맵·그래프 페이지가 같은 모양을 쓰도록 바깥 틀만 여기서 정하고, 안에 들어갈 것은 각 페이지가 넣는다.
// PC 메인 영역 맨 윗줄일 때의 위아래 배치는 index.css의 "PC 툴바 줄" 규칙이 정한다. MOBILE은 아래 기본값(위 3px·아래 8px)을 그대로 쓴다.
export default function Toolbar({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div data-capture-full-width-align className={`main-toolbar relative z-50 mt-[3px] mb-[8px] flex h-7 w-full shrink-0 items-center justify-between bg-ui-background/70 text-sm font-bold text-ui-white ${className}`}>
      {children}
    </div>
  )
}
