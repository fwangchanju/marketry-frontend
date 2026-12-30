import type { ReactNode } from 'react'
import type { ColorScaleConfig } from '@/utils/heatmapColorScale'
import { toValueLabel } from '@/utils/rankValueLabel'
import { rateInk } from '@/utils/rateInk'

// 등락률 칸의 폭·글자 크기와 선 끝에서 떨어지는 간격. 선(FlowLine)이 이미 오른쪽 6px을 비우므로 여기서는 모자란 만큼만 더한다.
// PC GRAPH의 등락률은 오른쪽으로 정렬하고 줄 오른쪽 끝에서 12px 띄운다. 막대그래프의 숫자와 같은 간격이고 스크롤바(6px)에 가리지 않는다. 폭은 두 자리 등락률(+15.9%)에 맞췄다(2026-12-28 사용자 결정).
// GRAPH는 끝점(반지름 3px)이 있어 3px, MOBILE은 틀 전체를 줄여 그리므로 글자 크기만큼 크게 준다.
const VALUE_CLASS = {
  compare: 'w-[52px] text-left text-[14px]',
  graph: 'w-[74px] pr-[12px] pl-[3px] text-right text-[15px]',
  mobile: 'w-[118px] pl-[9px] text-left text-[28px]',
}

// 하루 흐름 선과 그 오른쪽의 등락률. PC GRAPH(그룹·하위 그룹·종목)·MOBILE GRAPH·COMPARE가 같이 쓴다.
// MOBILE GRAPH와 COMPARE의 등락률은 왼쪽으로 정렬해 자기 선 끝에 붙인다(2026-12-25 사용자 결정). 간격은 여기서만 정하고 화면에서 따로 적지 않는다.
// 막대그래프처럼 바탕색 없이 색 글자로만 쓴다. 배지는 선과 겹쳐 정신이 없어 뺐다(2026-12-24 사용자 결정).
export default function FlowWithValue({ size, value, colorScale, children }: {
  size: keyof typeof VALUE_CLASS
  // 값이 없으면 선만 그린다.
  value: number | null
  colorScale: ColorScaleConfig
  // 선이 든 칸. 남는 폭을 모두 쓰도록 flex-1을 준다.
  children: ReactNode
}) {
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 items-center">
      {children}
      {value !== null && (
        <span data-flow-value className={`shrink-0 py-0.5 font-bold whitespace-nowrap tabular-nums ${VALUE_CLASS[size]}`} style={{ color: rateInk(value, 1, colorScale) }}>
          {toValueLabel(value, 1)}%
        </span>
      )}
    </div>
  )
}
