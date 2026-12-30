import { resolveHeatmapColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'

// 크림색 바탕에서 읽히는 상승·하락색 — 사용자가 정한 등락률 색 중 8% 자리의 색을 쓴다.
const INK_RATE = 8
// 지도에 맞춘 등락색은 팝업 바탕의 글자로는 옅어 팝업 글자색(팝업 안의 --ui-white)을 15% 섞는다(2026-12-26 사용자 지시, popupStyle.test.mjs가 명암을 검사한다).
const inkOnPopup = (color: string) => `color-mix(in srgb, ${color} 85%, var(--ui-white))`

// 크림색 창에 적는 등락률의 글자색. 0%는 색을 넣지 않으므로 부르는 쪽에서 뺀다.
export function popupRateInk(value: number, colorScale: ColorScaleConfig): string {
  return inkOnPopup(resolveHeatmapColor(Math.sign(value) * INK_RATE, colorScale))
}
