import type { RankColumnItem } from '@/utils/rankItems'
import { resolveHeatmapColor, resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { RANK_AXIS_BREAK_CUT_PX, RANK_AXIS_BREAK_BRIDGE_PX, RANK_AXIS_BREAK_GAP_PX, type buildRankAxis } from '@/utils/rankAxis'
import { toValueLabel } from '@/utils/rankValueLabel'

// 가로 막대 한 줄의 막대와 숫자. SUMMARY·MOBILE(RankBars)과 PC GRAPH(GraphRows)가 같이 쓴다. 부모는 relative이고 높이를 정한다.
export default function RankBarTrack({ item, bar, reservedWidth, highlightColor, referenceValueColor, colorScale, decimalPlaces, unit = '%' }: {
  item: RankColumnItem
  bar: ReturnType<ReturnType<typeof buildRankAxis>['barOf']>
  // 막대가 가장 길어도 숫자가 들어갈 자리.
  reservedWidth: number
  highlightColor: string
  referenceValueColor?: string
  colorScale: ColorScaleConfig
  decimalPlaces: number
  // 숫자 뒤 단위. 비교 시점과의 차이를 그릴 때만 %p다.
  unit?: '%' | '%p'
}) {
  const axisPosition = `calc((100% - ${reservedWidth}px) * ${bar.totalRatio}${bar.hasBreak ? ` + ${RANK_AXIS_BREAK_GAP_PX}px` : ''})`
  return (
    <>
      <div
        className={`absolute left-0 top-0 h-full border border-ui-control ${bar.hasBreak ? 'rounded-l-sm' : 'rounded-sm'}`}
        style={{
          width: `calc((100% - ${reservedWidth}px) * ${bar.primaryRatio})`,
          backgroundColor: item.isReference ? highlightColor : resolveHeatmapColor(item.value, colorScale),
        }}
      />
      {bar.hasBreak && (
        <>
          <div
            aria-hidden="true"
            className="absolute top-0 h-full border border-ui-control"
            style={{
              left: `calc((100% - ${reservedWidth}px) * ${bar.primaryRatio} + ${RANK_AXIS_BREAK_CUT_PX}px)`,
              width: RANK_AXIS_BREAK_BRIDGE_PX,
              backgroundColor: item.isReference ? highlightColor : resolveHeatmapColor(item.value, colorScale),
            }}
          />
          <div
            aria-hidden="true"
            className="absolute top-0 h-full rounded-r-sm border border-ui-control"
            style={{
              left: `calc((100% - ${reservedWidth}px) * ${bar.primaryRatio} + ${RANK_AXIS_BREAK_GAP_PX}px)`,
              width: `calc((100% - ${reservedWidth}px) * ${bar.tailRatio})`,
              backgroundColor: item.isReference ? highlightColor : resolveHeatmapColor(item.value, colorScale),
            }}
          />
        </>
      )}
      <span
        className="absolute top-1/2 -translate-y-1/2 whitespace-nowrap pl-1.5 font-bold tabular-nums"
        style={{
          left: axisPosition,
          color: item.isReference && referenceValueColor ? referenceValueColor : resolveHeatmapExtremeColor(item.value, colorScale),
        }}
      >
        {toValueLabel(item.value, decimalPlaces)}{unit}
      </span>
    </>
  )
}
