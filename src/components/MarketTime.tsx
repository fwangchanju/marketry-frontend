import { toShortDate, toShortDateLabel } from '@/utils/format'
import { resolveHeatmapColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'

// 국가 머리의 날짜와 시각 한 줄(HOME·COUNTRY·COMPARE). HOME이 기준이다(2027-01-02 사용자 결정). 쉰 날은 시각 자리에 휴장을 적는다.
// 칸이 250px보다 좁으면 요일을 빼고, 215px보다 좁으면 지수 이름이 잘리지 않게 숨긴다. 휴장은 빈 칸의 이유라 남긴다.
export default function MarketTime({ time, closedDate, colorScale, className = '' }: { time: string | null; closedDate?: string; colorScale: ColorScaleConfig; className?: string }) {
  const date = closedDate ?? time
  if (!date) return null
  return (
    <span data-market-time className={`ml-auto shrink-0 text-[12px] font-normal whitespace-nowrap tabular-nums text-ui-muted ${closedDate ? '' : '@max-[215px]:hidden'} ${className}`}>
      <span className="@max-[250px]:hidden">{toShortDateLabel(closedDate ? `${closedDate}T00:00:00` : date)}</span>
      <span className="hidden @max-[250px]:inline">{toShortDate(date)}</span>{' '}
      {/* 달력의 휴장일과 같은 색이다. 날짜는 다른 국가와 같은 회색으로 둔다(2026-12-26 사용자 결정). */}
      {closedDate ? <span style={{ color: resolveHeatmapColor(5, colorScale) }}>휴장</span> : time?.slice(11, 16)}
    </span>
  )
}
