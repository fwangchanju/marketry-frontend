// 줄 선이 틀 바닥 테두리와 이만큼 이내로 가까우면 두 줄로 보인다.
const NEAR_BORDER_PX = 4

// 틀 바닥 가까이에 걸린 줄 선이 바닥에서 떨어진 거리. 멀면 null.
// visibleBottom: 표 내용의 맨 위부터 지금 보이는 바닥까지의 길이(보이는 높이 + 스크롤 위치). 머리줄 높이는 줄 높이의 배수여야 한다.
export function lineGapToHide(visibleBottom: number, rowPx: number): number | null {
  const gap = visibleBottom % rowPx
  // 화면 배율 때문에 줄 선이 바닥보다 1px까지 아래에 있으면(번져 보인다) 바닥에 붙은 것으로 본다.
  if (rowPx - gap <= 1) return 0
  return gap <= NEAR_BORDER_PX ? gap : null
}
