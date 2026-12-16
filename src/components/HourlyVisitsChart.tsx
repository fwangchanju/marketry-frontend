import { formatCount } from '@/utils/formatCount'

// 시간대별 방문 막대그래프 — 0시부터 23시까지 막대 24개. 총 방문자·봇 접속과 같은 모양이고, 칸이 좁아 시각은 3시간마다 적는다.
// 0인 시각은 숫자 없이 흐린 얇은 막대로 둔다.
export default function HourlyVisitsChart({ rows, ariaLabel }: { rows: { hour: number; visitors: number }[]; ariaLabel: string }) {
  const max = Math.max(1, ...rows.map(row => row.visitors))
  return (
    <div className="flex h-full min-h-[140px] w-full items-end gap-1" role="img" aria-label={ariaLabel}>
      {rows.map(({ hour, visitors }) => (
        <div key={hour} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
          <span className="text-xs leading-none tabular-nums text-ui-text">{visitors === 0 ? '' : formatCount(visitors)}</span>
          <span
            className="w-full rounded-[2px] bg-[var(--brand)]"
            style={{ height: `${Math.max(visitors > 0 ? 6 : 2, (visitors / max) * 100)}%`, maxWidth: 40, maxHeight: 'calc(100% - 40px)', opacity: visitors > 0 ? 1 : 0.2 }}
          />
          <span className="flex h-[11px] w-full justify-center overflow-visible whitespace-nowrap text-[11px] leading-none tabular-nums text-ui-muted">{hour % 3 === 0 ? `${hour}시` : ''}</span>
        </div>
      ))}
    </div>
  )
}
