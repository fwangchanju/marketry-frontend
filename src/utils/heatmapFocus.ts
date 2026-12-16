import { createContext, useContext } from 'react'

// MAP 종목 검색에서 고른 종목. 같은 종목을 다시 골라도 다시 이동하도록 고를 때마다 새 객체를 만든다.
export interface HeatmapFocus {
  stockCode: string
}

// 지금 가운데로 확대해 보여 주는 종목의 코드. 종목 박스가 이 값으로 흰 외곽선을 그린다.
export const HeatmapFocusContext = createContext<string | null>(null)

export function useIsHeatmapFocused(stockCode: string): boolean {
  return useContext(HeatmapFocusContext) === stockCode
}
