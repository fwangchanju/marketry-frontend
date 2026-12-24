import { isLightColor, resolveHeatmapColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { toPctSigned } from '@/utils/format'

// 하루 흐름 선 오른쪽의 등락률 배지. PC GRAPH와 MOBILE GRAPH가 같이 쓰고 크기만 다르다.
export default function FlowValueBadge({ value, referenceColor, colorScale, decimalPlaces, className }: {
  value: number
  // 지수 줄이면 지수 색, 아니면 등락률 색을 쓴다.
  referenceColor?: string
  colorScale: ColorScaleConfig
  decimalPlaces: number
  className: string
}) {
  const backgroundColor = referenceColor ?? resolveHeatmapColor(value, colorScale)
  return (
    <span className={`shrink-0 rounded-sm text-center font-bold tabular-nums ${className}`} style={{ backgroundColor, color: backgroundColor.startsWith('#') && isLightColor(backgroundColor) ? 'var(--ui-surface)' : 'var(--ui-white)' }}>
      {toPctSigned(value, decimalPlaces)}
    </span>
  )
}
