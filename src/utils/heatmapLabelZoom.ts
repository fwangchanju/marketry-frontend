import { createContext, useContext } from 'react'

// MOBILE 종목 지도의 지도 자체 확대 배율. 종목 박스가 이 값으로 커진 크기에 맞춰 이름을 다시 맞춘다.
// 제공자가 없는 곳(PC 지도·캡처·스와이프 미리보기)은 1이라 지금과 똑같이 그린다.
export const HeatmapLabelZoomContext = createContext(1)

export function useHeatmapLabelZoom(): number {
  return useContext(HeatmapLabelZoomContext)
}
