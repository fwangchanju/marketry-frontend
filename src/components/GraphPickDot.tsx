// PC GRAPH 선 그래프의 두 목록에서 고른 줄의 표시. 목록마다 고른 한 줄만 흰 점으로 채운다(2026-12-25 사용자 결정, 바탕색으로는 표시하지 않는다).
// 고를 수 없는 줄(지수, 생략 줄)은 자리만 남겨 이름과 선의 가로 자리를 맞춘다.
// 줄 왼쪽 끝에서 8px 띄우고(2026-12-26 사용자 결정), 그만큼 오른쪽 여백을 당겨 이름과 선의 자리는 옮기지 않는다.
export default function GraphPickDot({ isSelected, isPickable = true }: { isSelected: boolean; isPickable?: boolean }) {
  return (
    <span aria-hidden="true" data-pick-dot={isSelected || undefined} className={`-mr-1 ml-2 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-ui-muted ${isPickable ? '' : 'invisible'}`}>
      {isSelected && <span className="h-2 w-2 rounded-full bg-ui-white" />}
    </span>
  )
}
