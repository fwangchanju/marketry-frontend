import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { HINT_BUBBLE_CLASS } from '@/components/hintBubbleStyle'
import { type CursorHint, cursorHintFrom } from '@/components/settings/cursorHint'

// 말풍선이 설정창 가장자리에서 띄우는 최소 간격.
const BUBBLE_MARGIN = 8
function CursorHintBubble({ hint, children }: { hint: CursorHint; children: ReactNode }) {
  const bubbleRef = useRef<HTMLDivElement>(null)
  // 마우스 오른쪽 아래에 띄우되 설정창 밖으로 나가지 않게 한다. 오른쪽에 자리가 모자라면 왼쪽으로 밀고, 아래에 모자라면 마우스 위로 뒤집는다.
  // 크기를 잰 뒤 DOM 위치만 직접 고치므로(상태를 다시 설정하지 않는다) 마우스가 움직여도 화면이 튀지 않는다.
  useLayoutEffect(() => {
    const el = bubbleRef.current
    if (!el) return
    const { width, height } = el.getBoundingClientRect()
    const { bounds } = hint
    const left = Math.max(bounds.left + BUBBLE_MARGIN, Math.min(hint.x + 12, bounds.right - BUBBLE_MARGIN - width))
    let top = hint.y + 16
    if (top + height > bounds.bottom - BUBBLE_MARGIN) {
      top = hint.y - height - 8
    }
    top = Math.max(bounds.top + BUBBLE_MARGIN, Math.min(top, bounds.bottom - BUBBLE_MARGIN - height))
    el.style.left = `${left}px`
    el.style.top = `${top}px`
  })
  // 설정창 안에 그리면 위치 지정(relative)된 아래 항목의 제목·버튼이 말풍선 위로 올라오므로, 화면 맨 바깥(body)에 고정 위치로 그린다.
  // 줄바꿈은 문구마다 <br />로 직접 정하고(w-max whitespace-nowrap), 한글이 중간에서 끊기지 않게 "활성화됩니다." 같은 끝 문구는
  // 공백을 &nbsp;로 묶어 둔다.
  return createPortal(
    <div
      ref={bubbleRef}
      role="status"
      style={{ position: 'fixed', left: 0, top: 0 }}
      className={`pointer-events-none z-50 w-max whitespace-nowrap ${HINT_BUBBLE_CLASS}`}
    >
      {children}
    </div>,
    document.body,
  )
}

// 막힌 컨트롤을 누르면 그 자리에서 왜 안 되는지 말풍선으로 알려 준다(커서가 벗어나면 사라진다). showOnHover를 주면 마우스를 올린 동안에도 커서를 따라 보여 준다.
// 막힌 영역 위에 투명한 덮개를 얹는 방식은 상위 업종 강조가 막혔을 때와 같다 — 덮개를 얹을 부모는 relative여야 한다.
export function BlockedClickHint({ className, showOnHover = false, children }: { className: string; showOnHover?: boolean; children: ReactNode }) {
  const [hint, setHint] = useState<CursorHint | null>(null)
  return (
    <>
      <span
        aria-hidden="true"
        className={`absolute z-10 cursor-not-allowed ${className}`}
        onPointerDown={e => {
          e.preventDefault()
          setHint(cursorHintFrom(e))
        }}
        onPointerEnter={showOnHover ? e => setHint(cursorHintFrom(e)) : undefined}
        onPointerMove={showOnHover ? e => setHint(cursorHintFrom(e)) : undefined}
        onPointerLeave={() => setHint(null)}
      />
      {hint && <CursorHintBubble hint={hint}>{children}</CursorHintBubble>}
    </>
  )
}
