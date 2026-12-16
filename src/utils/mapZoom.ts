// 모바일 종목 지도의 확대·이동 계산. 화면 위치 = 기준 위치 × scale + (x, y)다.
// 박스는 CSS로 늘리지 않고 확대한 좌표·크기로 다시 놓아서, 커진 박스 안에 이름이 들어가면 이름을 새로 그린다.
export interface ZoomTransform {
  scale: number
  x: number
  y: number
}
export interface Point {
  x: number
  y: number
}

export const MIN_SCALE = 1
export const MAX_SCALE = 6
export const IDENTITY: ZoomTransform = { scale: 1, x: 0, y: 0 }

// 지도가 영역을 벗어나 빈 곳이 보이지 않게 이동 범위를 제한한다.
export function clampTransform(transform: ZoomTransform, width: number, height: number): ZoomTransform {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, transform.scale))
  const x = Math.min(0, Math.max(width - width * scale, transform.x))
  const y = Math.min(0, Math.max(height - height * scale, transform.y))
  return { scale, x, y }
}

// 두 손가락 확대 — 처음 잡은 두 손가락 가운데(startMid) 아래에 있던 지도 위치가 지금 가운데(mid)를 따라가게 한다.
export function pinchTransform(start: ZoomTransform, startDistance: number, startMid: Point, distance: number, mid: Point, width: number, height: number): ZoomTransform {
  if (startDistance <= 0) return clampTransform(start, width, height)
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, start.scale * distance / startDistance))
  const ratio = scale / start.scale
  return clampTransform({ scale, x: mid.x - (startMid.x - start.x) * ratio, y: mid.y - (startMid.y - start.y) * ratio }, width, height)
}

export function panTransform(start: ZoomTransform, dx: number, dy: number, width: number, height: number): ZoomTransform {
  return clampTransform({ scale: start.scale, x: start.x + dx, y: start.y + dy }, width, height)
}

// 마우스 휠 한 칸마다 옮겨 가는 확대 단계(finviz와 같은 값).
const WHEEL_SCALES = [1, 1.5, 2.25, 3, 4.5, 6]

// 휠 방향으로 다음 단계 배율. 손가락으로 만든 중간 배율에서도 가장 가까운 다음 단계로 간다. 더 갈 단계가 없으면 null이다.
export function nextWheelScale(scale: number, zoomIn: boolean): number | null {
  const next = zoomIn
    ? WHEEL_SCALES.find(step => step > scale + 0.01)
    : WHEEL_SCALES.findLast(step => step < scale - 0.01)
  return next ?? null
}

// 종목 박스를 가운데 두는 확대 상태. 박스가 지도 폭의 15%(세로로 긴 MOBILE 지도는 30%)나 높이의 20%에 닿을 만큼, 1.5~6배 안에서 키운다.
export function focusTransform(box: { x: number; y: number; width: number; height: number }, width: number, height: number): ZoomTransform {
  const widthShare = width < height ? 0.3 : 0.15
  const scale = Math.min(MAX_SCALE, Math.max(1.5, Math.min((width * widthShare) / box.width, (height * 0.2) / box.height)))
  return clampTransform({ scale, x: width / 2 - (box.x + box.width / 2) * scale, y: height / 2 - (box.y + box.height / 2) * scale }, width, height)
}

// 두 확대 상태 사이의 중간 모습(progress 0~1). 화면에 보이는 지도 범위를 일정하게 좁히거나 넓혀, 커서 아래 지점이 움직이는 동안에도 제자리에 있다.
export function interpolateTransform(from: ZoomTransform, to: ZoomTransform, progress: number): ZoomTransform {
  if (progress >= 1) return to
  const mix = (a: number, b: number) => a + (b - a) * progress
  const scale = 1 / mix(1 / from.scale, 1 / to.scale)
  return { scale, x: mix(from.x / from.scale, to.x / to.scale) * scale, y: mix(from.y / from.scale, to.y / to.scale) * scale }
}
