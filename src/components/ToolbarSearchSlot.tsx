import type { ReactNode, Ref } from 'react'

// 툴바에서 배지 바로 오른쪽의 검색창 자리(SECTOR·STOCK·MEMBER·CHART, 2026-12-25 사용자 결정) — 배지와의 간격은 여기서만 정한다.
// Toolbar 안에서 배지(ToolbarModeText) 바로 다음에 둔다. 배지와 이 자리를 간격(gap)이 있는 상자로 함께 묶지 않는다.
// 검색창은 children으로 넣거나, 표가 스스로 그리는 화면은 ref로 자리만 넘긴다.
export default function ToolbarSearchSlot({ ref, children }: { ref?: Ref<HTMLDivElement>; children?: ReactNode }) {
  return <div ref={ref} className="ml-1 flex h-full min-h-0 min-w-0 flex-1 items-center">{children}</div>
}
