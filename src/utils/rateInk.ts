import { resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { shownRate } from '@/utils/rankValueLabel'

// GRAPH·COMPARE의 등락률 글자색. 0.0으로 적히는 값은 HOME처럼 흰색이다(2026-12-30 사용자 결정).
export const rateInk = (value: number, decimalPlaces: number, colorScale: ColorScaleConfig): string =>
  shownRate(value, decimalPlaces) === 0 ? 'var(--ui-white)' : resolveHeatmapExtremeColor(value, colorScale)
