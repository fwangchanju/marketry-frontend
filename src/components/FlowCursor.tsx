import type { Ref } from 'react'

// 하루 흐름 선의 세로 점선과 마우스가 있는 줄의 선 바로 위에 나오는 시각(2026-12-24 사용자 결정). 자리와 시각은 placeFlowCursor가 넣는다.
export default function FlowCursor({ ref }: { ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} data-flow-cursor aria-hidden="true" className="pointer-events-none absolute z-[1] hidden w-px bg-[repeating-linear-gradient(to_bottom,var(--ui-control-hover)_0_2px,transparent_2px_4px)]">
      <span className="absolute flex h-[18px] w-[46px] items-center justify-center bg-ui-control/70 text-[12px] leading-none tabular-nums text-ui-white" />
    </div>
  )
}
