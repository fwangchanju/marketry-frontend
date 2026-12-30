// 줄 선이 틀 바닥 테두리와 이만큼 이내로 가까우면 두 줄로 보인다.
const NEAR_BORDER_PX = 4

// 보이는 높이에 줄이 딱 떨어지게 맞춘 한 줄 높이. 남는 자투리를 모든 줄에 고르게 나눠 마지막 줄만 높아 보이지 않게 한다.
// bodyHeight: 머리줄을 뺀 보이는 높이. 마지막 줄의 아래 선(1px)은 틀 테두리가 대신하므로 그만큼 더해서 나눈다.
export function fittedRowPx(bodyHeight: number, rowPx: number): number {
  const count = Math.floor((bodyHeight + 1) / rowPx)
  return count < 1 ? rowPx : (bodyHeight + 1) / count
}

// 틀 바닥 가까이에 걸린 줄 선이 바닥에서 떨어진 거리. 멀면 null.
// visibleBottom: 표 첫 줄의 맨 위부터 지금 보이는 바닥까지의 길이(머리줄을 뺀 보이는 높이 + 스크롤 위치).
export function lineGapToHide(visibleBottom: number, rowPx: number): number | null {
  const gap = visibleBottom % rowPx
  // 줄 선이 바닥보다 1px까지 아래에 있으면(화면 배율이 소수면 번져 보인다) 바닥에 붙은 것으로 본다. 0.01은 소수 계산 오차다.
  if (rowPx - gap <= 1.01) return 0
  return gap <= NEAR_BORDER_PX ? gap : null
}

// 왼쪽 메뉴의 한 칸을 STOCK 표 두 줄에 맞출 때 쓰는 한 줄 높이(2026-12-30 사용자 결정). 표가 없는 페이지에서도 메뉴가 같은 자리에 있게 창 높이로 구한다.
// 215.2: 창 높이에서 표 본문을 뺀 나머지(표 머리줄 아래 끝 186px + 바닥의 안내 문구 줄과 구분선·테두리).
const OUTSIDE_TABLE_BODY_PX = 215.2
export function menuRowPx(windowHeight: number): number {
  return fittedRowPx(windowHeight - OUTSIDE_TABLE_BODY_PX, 30)
}
