import { useEffect, useState, type ReactNode } from 'react'

// 설정창과 정보 패널이 같은 기준을 쓰도록 헤더·탭 줄의 크기와 공통 틀을 한곳에서 관리한다.
export const SETTINGS_PANEL_TAB_ICON_CLASS = 'h-6 w-6'

// index.css의 settings-panel-enter/leave 시간과 같아야 한다.
const PANEL_ANIMATION_MS = 1000

// 설정창·정보 패널의 바깥 감싸개 — 여닫을 때 미끄러지는 움직임을 여기서만 만든다. 닫혀 있으면 아무것도 그리지 않는다.
export function SettingsPanelShell({ isOpen, isOnLeft, children }: { isOpen: boolean; isOnLeft: boolean; children: ReactNode }) {
  // 닫힐 때 사라지는 모습을 보여주려고, isOpen이 꺼져도 닫기 애니메이션이 끝날 때까지는 화면에 남겨 둔다.
  // animated는 열림 상태가 한 번이라도 바뀐 뒤에만 켜서, 페이지를 처음 열 때 이미 열려 있는 패널은 애니메이션 없이 보인다.
  const [mounted, setMounted] = useState(isOpen)
  const [animated, setAnimated] = useState(false)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen)
    setAnimated(true)
    if (isOpen) setMounted(true)
  }
  // 좌우를 바꿀 때는 여닫기 애니메이션을 다시 틀지 않는다. 자리를 옮기는 움직임(useSettingsPanelSide)과 겹친다.
  const [prevIsOnLeft, setPrevIsOnLeft] = useState(isOnLeft)
  if (isOnLeft !== prevIsOnLeft) {
    setPrevIsOnLeft(isOnLeft)
    if (isOpen) setAnimated(false)
  }
  useEffect(() => {
    if (isOpen || !mounted) return
    const timer = window.setTimeout(() => setMounted(false), PANEL_ANIMATION_MS)
    return () => window.clearTimeout(timer)
  }, [isOpen, mounted])

  if (!isOpen && !mounted) return null
  const sideName = isOnLeft ? 'left' : 'right'
  // 닫히는 동안에는 자리를 차지하지 않고 메인 영역과 툴바(z-50) 위에 떠서 나간다. 본문 줄의 여백 규칙(data-settings-panel-shell)도 바로 닫힌 모양이 된다.
  if (!isOpen) return <div data-settings-panel-leaving className={`pointer-events-none absolute inset-y-0 z-[60] flex ${isOnLeft ? 'left-0' : 'right-0'} settings-panel-leave-${sideName}`}>{children}</div>
  return <div data-settings-panel-shell className={`relative z-20 flex shrink-0 ${animated ? `settings-panel-enter-${sideName}` : ''}`}>{children}</div>
}

export function SettingsPanelHeader({ children }: { children: ReactNode }) {
  return <div className="flex h-[calc(27px_+_2*var(--divider))] settings-long-line-b shrink-0 items-center border-b border-ui-border px-4">{children}</div>
}

export function SettingsPanelTabList({ ariaLabel, children }: { ariaLabel: string; children: ReactNode }) {
  return (
    <nav role="tablist" aria-label={ariaLabel} className="flex h-[60px] settings-long-line-b shrink-0 items-stretch border-b border-ui-border bg-ui-panel px-1">
      {children}
    </nav>
  )
}
