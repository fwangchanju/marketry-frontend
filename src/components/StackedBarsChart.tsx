import { formatCount } from '@/utils/formatCount'

export interface StackedBar {
  key: string | number
  label: string
  // 아래부터 쌓는 순서다. 한 부분만 볼 때는 그 부분만 넘긴다.
  parts: readonly { key: string; count: number; color: string }[]
}

// STATS의 세로 막대그래프 — 총 방문자·봇 접속·시간대가 같이 쓴다.
// 막대 위에 합계, 아래에 날짜나 시각을 적고 0인 칸은 숫자 없이 흐린 얇은 막대로 둔다. 높이는 가장 큰 막대가 기준이다.
export default function StackedBarsChart({ bars, ariaLabel }: { bars: readonly StackedBar[]; ariaLabel: string }) {
  const totals = bars.map(bar => bar.parts.reduce((sum, part) => sum + part.count, 0))
  const max = Math.max(1, ...totals)
  return (
    <div className="flex h-full min-h-[140px] w-full items-end gap-1" role="img" aria-label={ariaLabel}>
      {bars.map((bar, index) => {
        const total = totals[index]
        return (
          <div key={bar.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className="text-xs leading-none tabular-nums text-ui-text">{total === 0 ? '' : formatCount(total)}</span>
            <span
              className="flex w-full flex-col-reverse overflow-hidden rounded-[2px]"
              style={{ height: `${Math.max(total > 0 ? 6 : 2, (total / max) * 100)}%`, maxWidth: 40, maxHeight: 'calc(100% - 40px)', backgroundColor: total === 0 ? 'var(--brand)' : undefined, opacity: total > 0 ? 1 : 0.2 }}
            >
              {bar.parts.map(part => <span key={part.key} style={{ flexGrow: part.count, backgroundColor: part.color }} />)}
            </span>
            <span className="flex h-[11px] w-full justify-center overflow-visible whitespace-nowrap text-[11px] leading-none tabular-nums text-ui-muted">{bar.label}</span>
          </div>
        )
      })}
    </div>
  )
}
