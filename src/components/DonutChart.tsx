import { formatCount } from '@/utils/formatCount'

// 도넛 차트 — 몇 개 안 되는 항목의 비율을 한눈에 본다(STATS의 PC·MOBILE, 2026-12-06 사용자 결정. 유입 경로는 2026-12-16부터).
// 가운데에 합계, 오른쪽에 항목별 색·이름·수·비율을 적는다. 색은 총 방문자 막대와 같은 짝(--brand, --brand-surface)을 쓴다.
export interface DonutSlice {
  key: string
  label: string
  count: number
  color: string
}

const SIZE = 140
const STROKE = 22
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

// 원 둘레를 따라 length만큼 간 자리의 좌표.
// 조각은 점선이 아니라 각각 호로 그린다 — 점선은 원의 이음매(12시)에서 마지막 조각 끝이 삐져나와 보였다(2027-01-01 사용자 제보).
function pointAt(length: number) {
  const angle = length / RADIUS
  return `${SIZE / 2 + RADIUS * Math.cos(angle)} ${SIZE / 2 + RADIUS * Math.sin(angle)}`
}

export default function DonutChart({ slices, ariaLabel, totalLabel }: { slices: DonutSlice[]; ariaLabel: string; totalLabel: string }) {
  const total = slices.reduce((sum, slice) => sum + slice.count, 0)
  const percent = (count: number) => (total > 0 ? Math.round((count / total) * 100) : 0)
  // 숫자 칸 폭은 가장 긴 숫자에 맞춰 자릿수가 달라도 오른쪽 끝이 맞게 한다.
  const countWidth = `${Math.max(...slices.map(slice => formatCount(slice.count).length))}ch`
  // 각 조각의 시작 위치는 앞 조각들 길이의 합이다.
  const lengths = slices.map(slice => (total > 0 ? (slice.count / total) * CIRCUMFERENCE : 0))
  const starts = lengths.map((_, index) => lengths.slice(0, index).reduce((sum, length) => sum + length, 0))
  return (
    <div className="flex h-full w-full items-center justify-center gap-8" role="img" aria-label={`${ariaLabel}: ${slices.map(slice => `${slice.label} ${slice.count} (${percent(slice.count)}%)`).join(', ')}`}>
      <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
        {/* 12시 방향에서 시계 방향으로 그린다. */}
        <svg aria-hidden="true" width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="-rotate-90">
          <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke="var(--ui-border)" strokeWidth={STROKE} />
          {slices.map((slice, index) => {
            if (lengths[index] <= 0) return null
            const shared = { fill: 'none', stroke: slice.color, strokeWidth: STROKE }
            // 한 항목이 전부면 호의 시작과 끝이 같아 그려지지 않으므로 원으로 그린다.
            if (lengths[index] >= CIRCUMFERENCE * 0.9999) return <circle key={slice.key} cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} {...shared} />
            return <path key={slice.key} d={`M${pointAt(starts[index])}A${RADIUS} ${RADIUS} 0 ${lengths[index] > CIRCUMFERENCE / 2 ? 1 : 0} 1 ${pointAt(starts[index] + lengths[index])}`} {...shared} />
          })}
        </svg>
        <div aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold leading-none tabular-nums text-ui-white">{formatCount(total)}</span>
          <span className="mt-1 text-[11px] leading-none text-ui-muted">{totalLabel}</span>
        </div>
      </div>
      <div aria-hidden="true" className="flex flex-col gap-3">
        {slices.map(slice => (
          <div key={slice.key} className="flex items-center gap-2 text-sm font-medium text-ui-text">
            <span className="size-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: slice.color }} />
            <span className="w-16">{slice.label}</span>
            <span className="text-right tabular-nums" style={{ minWidth: countWidth }}>{formatCount(slice.count)}</span>
            <span className="tabular-nums text-ui-muted">({percent(slice.count)}%)</span>
          </div>
        ))}
      </div>
    </div>
  )
}
