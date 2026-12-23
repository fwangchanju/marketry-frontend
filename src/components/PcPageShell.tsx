import { useRef, type ReactNode } from 'react'
import NavBar from '@/components/NavBar'
import NavBarPageActions from '@/components/NavBarPageActions'
import NavSubBar from '@/components/NavSubBar'
import ScreenshotModal from '@/components/ScreenshotModal'
import { useScreenshotShare } from '@/hooks/useScreenshotShare'
import { useSettingsPanelOpen } from '@/hooks/useSettingsPanelOpen'
import { useSettingsPanelSide } from '@/hooks/useSettingsPanelSide'

export interface PcPanelState {
  isOpen: boolean
  isOnLeft: boolean
  onOpenChange: (open: boolean) => void
}

// PC 화면의 바깥 껍데기 — 상단바·메뉴 줄·오른쪽 버튼 묶음(스크린샷·설정창)·본문 줄·옆 판 자리·스크린샷 창을 한곳에서 만든다.
// CHART(PcPageFrame), 글 페이지(DocumentPageLayout), 프로필, 관리자 페이지(AdminPageFrame)가 같이 쓴다. children이 메인 영역이고 스크린샷은 이 영역만 찍는다.
// MAP·GRAPH·SUMMARY·SECTOR·STOCK은 설정창 배치와 버튼이 따로 있어 쓰지 않는다.
export default function PcPageShell({ children, panel, panelName, before, noScreenshot = false }: {
  children: ReactNode
  // 오른쪽(또는 왼쪽)에 붙는 설정창·정보 패널. 없으면 자리도 만들지 않는다.
  panel?: (state: PcPanelState) => ReactNode
  // 버튼 이름에 쓰는 옆 판의 이름. 비우면 "설정창"이다.
  panelName?: string
  // 상단바보다 먼저 그려야 하는 것(배너 미리보기).
  before?: ReactNode
  noScreenshot?: boolean
}) {
  const mainRef = useRef<HTMLElement>(null)
  const { target, isOpen: isShareOpen, open, close, copy, copyLabel, isCopying } = useScreenshotShare()
  const { isOnLeft, toggleSide, rowRef } = useSettingsPanelSide()
  // 열림 상태는 다른 화면의 설정창과 같은 저장값을 쓴다.
  const [isOpen, setIsOpen] = useSettingsPanelOpen()
  return (
    <div className="flex h-screen select-none flex-col overflow-hidden bg-ui-background text-ui-white">
      {before}
      <NavBar />
      <NavSubBar
        actions={
          <NavBarPageActions
            onOpenShare={noScreenshot ? undefined : () => open(mainRef.current)}
            isScreenshotOpen={isShareOpen}
            onToggleSettings={() => setIsOpen(previous => !previous)}
            isSettingsOpen={isOpen}
            isSettingsOnLeft={isOnLeft}
            onToggleSettingsSide={toggleSide}
            settingsPanelName={panelName}
          />
        }
      />
      <div className="flex min-h-0 flex-1">
        {/* 다른 화면과 같은 본문 줄(main-settings-row) — 왼쪽 메뉴 자리만큼 비우고 좌우 4px 여백을 둔다. */}
        <div ref={rowRef} className="main-settings-row relative z-10 flex min-h-0 min-w-0 flex-1 overflow-hidden bg-ui-background">
          <main ref={mainRef} data-main-area className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-ui-background">
            {children}
          </main>
          {panel && (
            <div className={`flex shrink-0 ${isOnLeft ? 'order-first' : ''}`}>
              {panel({ isOpen, isOnLeft, onOpenChange: setIsOpen })}
            </div>
          )}
        </div>
      </div>
      {isShareOpen && <ScreenshotModal onClose={close} onCopy={copy} copyLabel={copyLabel} isCopying={isCopying} screenshotTarget={target} />}
    </div>
  )
}
