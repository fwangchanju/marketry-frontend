import { resolveHeatmapColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'

// COMPARE·COUNTRY 국가 머리의 날짜와 시각. 창 너비와 상관없이 두 줄로 둔다(2026-12-24 사용자 결정).
export default function CompareTime({ time, closedDate, colorScale, className }: { time: string | null; closedDate?: string; colorScale: ColorScaleConfig; className: string }) {
  if (!time && !closedDate) return null
  return (
    <span className={`flex w-[32px] shrink-0 flex-col items-center text-[11px] leading-[12px] font-medium tabular-nums text-ui-muted ${className}`}>
      <span>{(closedDate ?? time)?.slice(5, 10)}</span>
      {/* 달력의 휴장일과 같은 색이다. 날짜는 다른 국가와 같은 회색으로 둔다(2026-12-26 사용자 결정). */}
      {closedDate ? <span style={{ color: resolveHeatmapColor(5, colorScale) }}>휴장</span> : <span>{time?.slice(11, 16)}</span>}
    </span>
  )
}
