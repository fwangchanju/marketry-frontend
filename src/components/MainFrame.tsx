import type { HTMLAttributes, Ref } from 'react'

// PC 메인 영역 본문(툴바 줄과 하단 줄 사이)의 공통 틀. 표·STATS 칸·관리자·정보 페이지가 같이 쓴다.
// 남는 높이를 모두 채워 바닥 위치가 화면마다 같고, 바깥 테두리는 여기서만 그린다. 화면이 테두리나 높이를 따로 정하지 않는다.
// borderless: 본문이 자기 칸·카드를 직접 그리는 화면.
export default function MainFrame({ borderless = false, className = '', ref, ...rest }: HTMLAttributes<HTMLDivElement> & { borderless?: boolean; ref?: Ref<HTMLDivElement> }) {
  return <div ref={ref} data-main-frame className={`relative min-h-0 min-w-0 flex-1 ${borderless ? '' : 'border border-ui-border'} ${className}`} {...rest} />
}
