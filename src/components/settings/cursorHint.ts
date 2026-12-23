import type { PointerEvent as ReactPointerEvent } from 'react'

// 섹션 전체가 막혔을 때의 안내 말풍선은 섹션 아래 끝이 아니라 마우스 커서 바로 옆에 띄운다 —
// 섹션이 높아도 안내가 컨트롤에서 멀어지지 않는다. x·y는 마우스의 화면 좌표이고, bounds는 말풍선이 나가면 안 되는 설정창의 화면 위치다.
export interface CursorHint {
  x: number
  y: number
  bounds: { left: number; right: number; top: number; bottom: number }
}
export const cursorHintFrom = (e: ReactPointerEvent<HTMLElement>): CursorHint => {
  const sidebar = e.currentTarget.closest('[data-settings-panel]')?.getBoundingClientRect()
  const bounds = sidebar
    ? { left: sidebar.left, right: sidebar.right, top: sidebar.top, bottom: sidebar.bottom }
    : { left: 0, right: window.innerWidth, top: 0, bottom: window.innerHeight }
  return { x: e.clientX, y: e.clientY, bounds }
}
