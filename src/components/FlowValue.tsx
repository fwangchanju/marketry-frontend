import { resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { toPctSigned } from '@/utils/format'

// 하루 흐름 선 오른쪽의 등락률. PC GRAPH·MOBILE GRAPH·COMPARE가 같이 쓰고 크기만 다르다.
// 막대그래프처럼 바탕색 없이 색 글자로만 쓴다. 배지는 선과 겹쳐 정신이 없어 뺐다(2026-12-24 사용자 결정).
export default function FlowValue({ value, colorScale, decimalPlaces, className }: {
  value: number
  colorScale: ColorScaleConfig
  decimalPlaces: number
  className: string
}) {
  return (
    <span className={`shrink-0 pr-1 text-right font-bold tabular-nums ${className}`} style={{ color: resolveHeatmapExtremeColor(value, colorScale) }}>
      {toPctSigned(value, decimalPlaces)}
    </span>
  )
}
