import type { Ref } from 'react'

// 하루 흐름 선의 세로 점선과 아래 끝의 시각. 자리와 시각은 placeFlowCursor가 넣는다.
export default function FlowCursor({ ref }: { ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} data-flow-cursor aria-hidden="true" className="pointer-events-none absolute z-[1] hidden w-px bg-[repeating-linear-gradient(to_bottom,var(--ui-control-hover)_0_2px,transparent_2px_4px)]">
      <span className="absolute bottom-0 left-1/2 flex h-[18px] -translate-x-1/2 items-center bg-ui-control px-1.5 text-[12px] leading-none tabular-nums text-ui-white" />
    </div>
  )
}
