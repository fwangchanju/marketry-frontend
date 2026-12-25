import { useState } from 'react'

// 켜짐 색과 마우스를 올린 색이 같은 버튼을 눌러 끄면, 마우스가 위에 있는 동안 계속 켜진 것처럼 보인다.
// 꺼지는 순간부터 마우스가 나갔다 다시 올라올 때까지 호버 색을 멈춘다(2026-12-25 사용자 결정).
// 버튼에 돌려받은 값을 펼쳐 넣고, 호버 색은 toolbarIconButton.ts의 BRAND_HOVER_CLASS로 쓴다.
export function useOffHoverMute(isOn: boolean) {
  const [wasOn, setWasOn] = useState(isOn)
  const [isMuted, setIsMuted] = useState(false)
  if (isOn !== wasOn) {
    setWasOn(isOn)
    setIsMuted(wasOn)
  }
  const release = () => setIsMuted(false)
  return { 'data-hover-muted': isMuted || undefined, onPointerEnter: release, onPointerLeave: release }
}
