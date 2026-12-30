import type { CompareColumn } from '@/components/CompareScreen'
import CompareTime from '@/components/CompareTime'
import FlowLine from '@/components/FlowLine'
import MarketFlagIcon from '@/components/MarketFlagIcon'
import type { FlowSeries } from '@/utils/dayFlow'
import { COMPARE_COUNTRY_NAMES, compareFlagOf } from '@/utils/compareCountry'
import { countryLeaders, leaderBarMax, LEADER_GROUP_COUNT, LEADER_STOCK_COUNT } from '@/utils/countryLeaders'
import { toPctSigned } from '@/utils/format'
import { isLightColor, resolveHeatmapColor, resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import type { RateDirection } from '@/utils/leadingGroups'

// 이름·그래프·등락률의 칸. 좁은 칸에서는 이름에 자리를 더 준다.
const ROW_CLASS = 'grid min-h-[21px] grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)_60px] items-center gap-2 @max-[215px]:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_52px] @max-[215px]:gap-[5px]'

interface ViewProps {
  direction: RateDirection
  isFlowView: boolean
  colorScale: ColorScaleConfig
}

// COUNTRY의 주도 종목 — 국가마다 많이 오른(내린) 대분류 다섯 개와 그 안의 종목 세 개씩(2026-12-30 사용자 결정). 칸이 모자라도 네 국가의 줄은 나란하다.
export default function CountryLeaders({ columns, ...view }: { columns: readonly CompareColumn[] } & ViewProps) {
  return (
    <div data-country-leaders className="grid min-h-0 flex-1 grid-cols-4 grid-rows-[minmax(0,1fr)] gap-1.5 tabular-nums">
      {columns.map(column => <LeaderColumn key={column.id} column={column} {...view} />)}
    </div>
  )
}

function LeaderColumn({ column, direction, isFlowView, colorScale }: { column: CompareColumn } & ViewProps) {
  const { id, index, slotCount } = column
  const groups = countryLeaders(column.cells, direction)
  // 막대 길이는 국가마다 가장 큰 값에 맞춘다. 국가끼리의 크기는 숫자로 본다.
  const barMax = leaderBarMax(groups)
  const upColor = resolveHeatmapExtremeColor(1, colorScale)
  const downColor = resolveHeatmapExtremeColor(-1, colorScale)
  const graph = (value: number, series: FlowSeries | undefined, isGroup: boolean) => isFlowView
    ? <span className="block h-full max-h-9 min-w-0"><FlowLine series={series} slotCount={slotCount} upColor={upColor} downColor={downColor} showEnd={false} /></span>
    : <span data-leader-bar className={`block min-w-0 ${isGroup ? 'h-[18px]' : 'h-[14px] opacity-55'}`}><span className="block h-full rounded-[1px]" style={{ width: `${Math.max(2, (Math.abs(value) / barMax) * 100)}%`, backgroundColor: isGroup ? resolveHeatmapColor(value, colorScale) : resolveHeatmapExtremeColor(value, colorScale) }} /></span>
  return (
    <section data-leader-column={id} aria-label={COMPARE_COUNTRY_NAMES[id]} className="@container flex min-w-0 flex-col bg-ui-surface px-3.5 py-2.5 max-[1300px]:px-2.5">
      <div className="flex h-[30px] shrink-0 items-center gap-[7px] text-[16px] font-bold whitespace-nowrap @max-[215px]:gap-[5px] @max-[215px]:text-[14px]">
        <MarketFlagIcon flag={compareFlagOf(id)} className="!h-4" />
        <span className="min-w-0 truncate text-[var(--brand)]">{index.name}</span>
        {index.value !== null && <span style={{ color: resolveHeatmapExtremeColor(index.value, colorScale) }}>{toPctSigned(index.value, 1)}</span>}
        {/* 칸이 좁으면 시각은 빼고, 휴장은 빈 칸의 이유라 남긴다. */}
        <CompareTime time={column.time} closedDate={column.closedDate} colorScale={colorScale} className={`ml-auto ${column.closedDate ? '' : '@max-[215px]:hidden'}`} />
      </div>
      {Array.from({ length: LEADER_GROUP_COUNT }, (_, position) => {
        const group = groups[position]
        return (
          <div key={position} data-leader-group={group?.name} className={`flex min-h-[104px] flex-1 flex-col justify-center border-t py-1 ${group ? 'border-ui-white/10' : 'border-transparent'}`}>
            {group && (
              <>
                <h3 className={`m-0 h-9 shrink text-[16px] font-bold @max-[215px]:text-[14px] ${ROW_CLASS}`}>
                  <span data-leader-name className="min-w-0 truncate">{group.name}</span>
                  {graph(group.value, group.series, true)}
                  <HeatBadge value={group.value} colorScale={colorScale} />
                </h3>
                {Array.from({ length: LEADER_STOCK_COUNT }, (_, row) => {
                  const item = group.stocks[row]
                  return (
                    <div key={row} data-leader-stock={item?.stock.stockCode} className={`h-[30px] shrink text-[14px] text-ui-text @max-[215px]:text-[13px] ${ROW_CLASS}`}>
                      {item && (
                        <>
                          <span data-leader-name className="min-w-0 truncate">{item.stock.stockName}</span>
                          {graph(item.value, column.stockFlows?.[item.stock.stockCode], false)}
                          <span className="text-right font-bold" style={{ color: resolveHeatmapExtremeColor(item.value, colorScale) }}>{toPctSigned(item.value, 1)}</span>
                        </>
                      )}
                    </div>
                  )
                })}
              </>
            )}
          </div>
        )
      })}
    </section>
  )
}

// MAP과 같은 색으로 칠한 그룹 등락률.
function HeatBadge({ value, colorScale }: { value: number; colorScale: ColorScaleConfig }) {
  const backgroundColor = resolveHeatmapColor(value, colorScale)
  return <span className="flex h-6 items-center justify-center rounded-sm text-[15px] @max-[215px]:text-[13px]" style={{ backgroundColor, color: isLightColor(backgroundColor) ? 'var(--ui-surface)' : undefined }}>{toPctSigned(value, 1)}</span>
}
