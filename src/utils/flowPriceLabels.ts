import type { FlowShape } from './dayFlow.ts'

// 종목 창 그래프에 현재가를 적을 자리(2026-12-26 사용자 결정). 보통은 끝점 오른쪽이고, 장이 끝나 오른쪽이 모자라면 끝점 위나 아래다.
// y는 그래프 높이에 대한 px이고 글자의 세로 가운데다.
const SIDE_MAX_X = 78
const LINE_GAP = 11
const RECENT_POINTS = 24

export function currentPriceLabel(shape: FlowShape, height: number, isDown: boolean): { side: 'right' | 'inside'; y: number } {
  const px = (percent: number) => (percent / 100) * height
  const end = px(shape.end.y)
  const zero = px(shape.zeroY)
  const outward = isDown ? 1 : -1
  const recent = shape.points.slice(-RECENT_POINTS).map(point => px(point.y))
  // 그래프 아래로 나가면 양 끝 시각과 겹치므로 선과 점선보다 위에 적는다.
  const above = (y: number) => {
    if (y <= height) return y
    const top = Math.min(...recent)
    return (zero > top - 2 * LINE_GAP ? Math.min(top, zero) : top) - LINE_GAP
  }
  if (shape.end.x <= SIDE_MAX_X) {
    // 등락률이 0%에 가까우면 숫자가 전일 종가 점선에 걸리지 않게 띄운다.
    return { side: 'right', y: Math.abs(end - zero) < LINE_GAP ? above(zero + outward * LINE_GAP) : end }
  }
  // 끝점 앞의 선이 지나가는 쪽을 피한다. 양쪽 다 지나가면 선을 채운 면 쪽에 둔다.
  const isOutwardFree = isDown ? Math.max(...recent) < end + 10 : Math.min(...recent) > end - 10
  return { side: 'inside', y: above(end + (isOutwardFree ? outward : -outward) * 14) }
}
