import { formatCount } from '@/utils/formatCount'

// 가로 막대 — 항목마다 이름·막대·사람 수를 한 줄에 둔다. 가장 큰 값이 가득 찬 길이다. 0명인 항목은 숫자 없이 흐린 얇은 막대로만 둔다.
// 이름 칸 폭은 가장 긴 이름에 맞춘다(고정 폭이면 짧은 이름 앞이 비어 칸 안 좌우 여백이 어긋난다, 2026-12-06 사용자 지적).
// 왼쪽 여백(이름 앞)은 가장 긴 막대 뒤 숫자 다음 여백(간격 8px + 칸 여백)과 같게 8px를 둔다.
export interface HorizontalBarRow {
  key: string
  label: string
  count: number
  barClass: string
  textClass: string
}

// 비율 글자 — 0은 아니지만 반올림하면 0이 되는 작은 값은 "<1%"로 적는다.
const percentText = (count: number, total: number) => {
  const percent = Math.round((count / total) * 100)
  return percent === 0 ? '<1%' : `${percent}%`
}

// 가장 낮은 칸(280px)에는 12px 간격으로 7줄까지 들어간다. 그보다 많으면 간격을 6px로 줄인다(2026-12-31 사용자 결정).
const ROOMY_ROW_COUNT = 7

// showPercent를 주면 숫자 옆에 전체 중 비율을 적는다(많이 본 화면, 2026-12-16 사용자 결정. DonutChart와 달리 1% 미만은 "<1%"로 적는다).
export default function HorizontalBarsChart({ rows, ariaLabel, showPercent = false }: { rows: HorizontalBarRow[]; ariaLabel: string; showPercent?: boolean }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0)
  const max = Math.max(1, ...rows.map(row => row.count))
  return (
    <div className={`grid h-full min-h-[140px] w-full grid-cols-[max-content_minmax(0,1fr)] content-center items-center gap-x-3 ${rows.length > ROOMY_ROW_COUNT ? 'gap-y-1.5' : 'gap-y-3'} pl-2`} role="img" aria-label={ariaLabel}>
      {rows.map(row => (
        <div key={row.key} className="contents">
          <span className={`whitespace-nowrap text-right text-sm font-medium ${row.textClass}`}>{row.label}</span>
          <span className="flex h-5 min-w-0 flex-1 items-center gap-2">
      <span className={`block h-full min-w-px rounded-[2px] ${row.barClass}`} style={{ flexBasis: 0, flexGrow: row.count, opacity: row.count > 0 ? 1 : 0.2 }} />
            {(row.count > 0 || showPercent) && <span className="shrink-0 whitespace-nowrap text-xs font-medium tabular-nums text-ui-text">{formatCount(row.count)}{showPercent && row.count > 0 && <span className="ml-1 text-ui-muted">({percentText(row.count, total)})</span>}</span>}
            <span aria-hidden="true" className="min-w-0" style={{ flexBasis: 0, flexGrow: Math.max(0, max - row.count) }} />
          </span>
        </div>
      ))}
    </div>
  )
}
