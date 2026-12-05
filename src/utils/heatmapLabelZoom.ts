import { createContext, useContext } from 'react'

// 종목 지도의 지도 자체 확대 배율(MOBILE·PC). 종목 박스는 글자 크기를 그대로 두고, 이 값으로 숨은 이름을 보일지만 정한다.
// 제공자가 없는 곳(PC 지도·캡처·스와이프 미리보기)은 1이라 지금과 똑같이 그린다.
export const HeatmapLabelZoomContext = createContext(1)

export function useHeatmapLabelZoom(): number {
  return useContext(HeatmapLabelZoomContext)
}
