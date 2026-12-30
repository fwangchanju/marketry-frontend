import type { ComponentProps, CSSProperties, MouseEvent, ReactNode } from 'react'
import NavBar from '@/components/NavBar'
import NavBarPageActions from '@/components/NavBarPageActions'
import NavSubBar from '@/components/NavSubBar'
import ScreenshotModal from '@/components/ScreenshotModal'
import { usePcPageShell, type PcPageShellState } from '@/hooks/usePcPageShell'

export interface PcPanelState {
  isOpen: boolean
  isOnLeft: boolean
  onOpenChange: (open: boolean) => void
}

interface Props {
  children: ReactNode
  // 오른쪽(또는 왼쪽)에 붙는 설정창·정보 패널. 없으면 자리도 만들지 않는다.
  panel?: (state: PcPanelState) => ReactNode
  // 버튼 이름에 쓰는 옆 판의 이름. 비우면 "설정창"이다.
  panelName?: string
  // 상단바보다 먼저 그려야 하는 것(배너 미리보기).
  before?: ReactNode
  noScreenshot?: boolean
  // 스크린샷 창에 더 넘길 것(준비 여부, 빈 화면 안내, 항목별 캡처).
  screenshot?: Pick<ComponentProps<typeof ScreenshotModal>, 'captureReady' | 'emptyPreview' | 'mobileRegionOption' | 'onMobileSelectionChange'>
  onCloseScreenshot?: () => void
  // 밖에서 메인 영역을 찾아 찍을 때 쓰는 이름과 준비 여부.
  capture?: { id: string; isReady: boolean }
  style?: CSSProperties
}

// 메인 영역에서 브라우저 우클릭 메뉴를 띄우지 않는다(2026-12-30 사용자 결정). MAP의 우클릭 창은 그대로 뜬다. 입력창(붙여넣기), 링크(새 탭에서 열기), 글자를 복사하게 열어 둔 곳(관리자 회원 표)은 남긴다.
const BROWSER_MENU_ALLOWED = 'input, textarea, [contenteditable="true"], a[href], .select-text'
function blockBrowserMenu(event: MouseEvent) {
  if (!(event.target as Element).closest(BROWSER_MENU_ALLOWED)) event.preventDefault()
}

// 모든 PC 화면의 바깥 껍데기 — 상단바·메뉴 줄·오른쪽 버튼 묶음(스크린샷·설정창)·본문 줄·옆 판 자리·스크린샷 창을 한곳에서 만든다(2026-12-24 사용자 결정).
// 화면은 메인 영역(children)과 옆 판(panel)만 넘긴다. 스크린샷은 메인 영역만 찍는다.
export default function PcPageShell({ shell, ...props }: Props & { shell?: PcPageShellState }) {
  return shell ? <ShellView shell={shell} {...props} /> : <SelfStateShell {...props} />
}

function SelfStateShell(props: Props) {
  return <ShellView shell={usePcPageShell()} {...props} />
}

function ShellView({ shell, children, panel, panelName, before, noScreenshot = false, screenshot, onCloseScreenshot, capture, style }: Props & { shell: PcPageShellState }) {
  const { mainRef, share, side, isPanelOpen, setIsPanelOpen } = shell
  const { isOnLeft, toggleSide, rowRef } = side
  return (
    <div className="flex h-screen select-none flex-col overflow-hidden bg-ui-background text-ui-white" style={style}>
      {before}
      <NavBar />
      <NavSubBar
        actions={
          <NavBarPageActions
            onOpenShare={noScreenshot ? undefined : () => share.open(mainRef.current)}
            isScreenshotOpen={share.isOpen}
            onToggleSettings={() => setIsPanelOpen(previous => !previous)}
            isSettingsOpen={isPanelOpen}
            isSettingsOnLeft={isOnLeft}
            onToggleSettingsSide={toggleSide}
            settingsPanelName={panelName}
          />
        }
      />
      <div className="flex min-h-0 flex-1">
        {/* 본문 줄(main-settings-row) — 왼쪽 메뉴 자리만큼 비우고 좌우 4px 여백과 설정창 둘레 구분선을 둔다. */}
        <div ref={rowRef} className="main-settings-row relative z-10 flex min-h-0 min-w-0 flex-1 overflow-hidden bg-ui-background">
          {/* min-w-0: 본문이 넓어도 설정창을 밀어내지 않고 이 안에서만 처리한다. */}
          <main ref={mainRef} data-main-area onContextMenu={blockBrowserMenu} data-captureid={capture?.id} data-capture-ready={capture?.isReady} className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-ui-background">
            {children}
          </main>
          {panel && (
            <div className={`flex shrink-0 ${isOnLeft ? 'order-first' : ''}`}>
              {panel({ isOpen: isPanelOpen, isOnLeft, onOpenChange: setIsPanelOpen })}
            </div>
          )}
        </div>
      </div>
      {share.isOpen && (
        <ScreenshotModal
          onClose={() => {
            share.close()
            onCloseScreenshot?.()
          }}
          onCopy={share.copy}
          copyLabel={share.copyLabel}
          isCopying={share.isCopying}
          screenshotTarget={share.target}
          {...screenshot}
        />
      )}
    </div>
  )
}
