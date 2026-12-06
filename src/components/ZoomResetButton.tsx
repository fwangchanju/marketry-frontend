import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { useIsNarrowScreen } from '@/hooks/useIsNarrowScreen'
import { MOBILE_POPUP_SCALE } from '@/utils/mobilePopupScale'

// 지도 자체 확대의 "원래 크기" 버튼 — 종목 지도(MOBILE·PC)와 MOBILE 업종 지도가 같이 쓴다.
// MOBILE 지도 판은 화면 폭에 맞춰 줄여 그리므로(약 0.48배) 판 안의 버튼도 같이 작아져 보이지 않았다(2026-12-06 사용자 제보).
// 색은 주요 버튼과 같은 청록(--brand-surface, 캘린더 적용·사용 방법 닫기와 같음)이다 — 어두운 회색은 지도 위에서 묻혔다(2026-12-06 사용자 결정).
// PC 버튼(32px 높이·13px 글자)이 원본이고, MOBILE은 다른 MOBILE 팝업·버튼과 같은 규칙(MOBILE_POPUP_SCALE, PC의 1.3배)으로 보이게 한다.
// 판이 줄어든 비율을 재서 그만큼 되돌린 뒤 1.3배를 곱한다. PC는 그대로다.
export default function ZoomResetButton({ onReset, onPointerDown }: {
  onReset: () => void
  onPointerDown?: (event: PointerEvent<HTMLButtonElement>) => void
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const isMobile = useIsNarrowScreen()
  const [scale, setScale] = useState(1)
  // 지도를 끌어 옮긴 직후에는 지도 쪽이 다음 클릭 하나를 막는다(끌기 끝의 클릭 방지). 그래서 누르고 뗄 때 바로 되돌리고,
  // 클릭은 키보드(Enter·Space, detail 0)로 누른 경우만 받는다.
  const pressedRef = useRef(false)
  useLayoutEffect(() => {
    const parent = ref.current?.offsetParent as HTMLElement | null
    if (!parent || parent.offsetWidth <= 0) return
    const drawn = parent.getBoundingClientRect().width / parent.offsetWidth
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 그려진 판의 축소 비율은 화면에 놓인 뒤에야 잴 수 있다.
    if (drawn > 0 && Math.abs(drawn - 1) > 0.01) setScale(drawn)
  }, [])
  return (
    <button
      ref={ref}
      type="button"
      onPointerDown={event => {
        // 버튼 누르기가 지도 끌기·페이지 밀기로 이어지지 않게 한다.
        event.stopPropagation()
        pressedRef.current = event.button === 0
        onPointerDown?.(event)
      }}
      onPointerUp={() => {
        if (!pressedRef.current) return
        pressedRef.current = false
        onReset()
      }}
      onPointerLeave={() => { pressedRef.current = false }}
      onClick={event => { if (event.detail === 0) onReset() }}
      className="absolute bottom-2 left-2 z-10 h-[32px] rounded-[4px] border-0 bg-brand-surface px-3 text-[13px] font-medium text-ui-white shadow-lg transition-colors hover:bg-brand-surface-hover"
      style={isMobile ? { transform: `scale(${MOBILE_POPUP_SCALE / scale})`, transformOrigin: 'bottom left' } : undefined}
    >
      원래 크기
    </button>
  )
}
