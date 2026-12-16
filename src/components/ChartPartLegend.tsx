// 쌓은 막대그래프의 범례 — STATS의 총 방문자·봇 접속이 같이 쓴다.
// onSelect를 주면 이름이 버튼이 되어 누른 것만 그래프에 보인다. 합친 그래프로 돌아가는 일은 칸의 제목 배지가 한다(2026-12-16 사용자 결정).
export default function ChartPartLegend<Key extends string>({ items, selected = null, onSelect, gapClass = 'gap-3' }: {
  items: readonly { key: Key; label: string; color: string }[]
  selected?: Key | null
  onSelect?: (key: Key) => void
  gapClass?: string
}) {
  return (
    <div className={`flex shrink-0 items-center ${gapClass} text-[11px] leading-none text-ui-muted`}>
      {items.map(({ key, label, color }) => {
        const content = <><span className="size-2 rounded-[2px]" style={{ backgroundColor: color }} />{label}</>
        if (!onSelect) return <span key={key} className="flex items-center gap-1">{content}</span>
        const isSelected = selected === key
        return (
          <button
            key={key}
            type="button"
            aria-label={`${label}만 보기`}
            aria-pressed={isSelected}
            onClick={() => onSelect(key)}
            // 글자 위치는 그대로 두고 누르는 칸만 넓힌다(옆 이름과 겹치지 않는 만큼).
            className={`-mx-1 -my-1.5 flex cursor-pointer items-center gap-1 border-0 bg-transparent px-1 py-1.5 text-[11px] leading-none transition-colors hover:text-ui-white ${isSelected ? 'text-ui-white' : 'text-ui-muted'} ${selected !== null && !isSelected ? 'opacity-40 hover:opacity-100' : ''}`}
          >
            {content}
          </button>
        )
      })}
    </div>
  )
}
