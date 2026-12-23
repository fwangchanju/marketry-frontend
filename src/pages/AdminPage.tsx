import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'
import { useRef, useState } from 'react'
import NavBar from '@/components/NavBar'
import NavSubBar from '@/components/NavSubBar'
import NavBarPageActions from '@/components/NavBarPageActions'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import AdminMembers from '@/components/AdminMembers'
import Toolbar from '@/components/Toolbar'
import ToolbarModeText from '@/components/ToolbarModeText'
import { adminMenu } from '@/utils/marketMenu'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import ScreenshotModal from '@/components/ScreenshotModal'
import { useSession } from '@/hooks/useSession'
import { useSettingsPanelSide } from '@/hooks/useSettingsPanelSide'
import { screenshotElementToClipboard, copyDataUrlToClipboard } from '@/utils/screenshotToClipboard'
import { isAdminSession } from '@/utils/adminAccess'

// 관리자 전용 페이지 — 모든 사용자가 보는 MARKETRY 맵을 바꾸는 작업을 일반 작업 화면(Custom)과 떨어뜨려 둔다.
// 메인 영역은 회원 정보 조회. 운영 기능은 Custom, 미사용 설정은 Map의 관리자 전용 탭에 있다.
// 화면에서 숨기는 것과 별개로 서버도 /api/admin/** 을 ADMIN만 허용한다. 관리자가 아니면 안내 문구만 보여 준다
// (자동으로 SUMMARY로 보내면 로그인이 끝나기 전에 잘못 쫓겨날 수 있다).
export default function AdminPage() {
  const { data: session, isLoading } = useSession()
  const isAdmin = isAdminSession(session)
  const [isShareOpen, setIsShareOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useLocalPersistedState('settingsPanel.open', true)
  const { isOnLeft: isSettingsOnLeft, toggleSide: toggleSettingsSide } = useSettingsPanelSide()
  // 설정창 항목은 회원 표가 그려 준다(검색·정렬·필터 상태가 표에 있어서) — 자리만 여기서 만든다.
  const [specialTarget, setSpecialTarget] = useState<HTMLElement | null>(null)
  const [nicknameTarget, setNicknameTarget] = useState<HTMLElement | null>(null)
  const [paginationTarget, setPaginationTarget] = useState<HTMLElement | null>(null)
  const [toolbarSearchTarget, setToolbarSearchTarget] = useState<HTMLElement | null>(null)
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copying' | 'copied' | 'error'>('idle')
  const screenshotRef = useRef<HTMLDivElement>(null)

  const handleCopy = async (previewSrc?: string | null) => {
    if (!previewSrc && !screenshotRef.current) return
    setCopyStatus('copying')
    try {
      if (previewSrc) await copyDataUrlToClipboard(previewSrc)
      else if (screenshotRef.current) await screenshotElementToClipboard(screenshotRef.current)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('error')
    } finally {
      setTimeout(() => setCopyStatus('idle'), 2000)
    }
  }
  const copyLabel = copyStatus === 'copying' ? 'Copying' : copyStatus === 'copied' ? 'Copied' : copyStatus === 'error' ? 'Failed' : 'Copy'

  return (
    <div className="flex h-screen select-none flex-col overflow-hidden bg-ui-background">
      <NavBar />
      <NavSubBar
        actions={
          <NavBarPageActions
            isSettingsOnLeft={isSettingsOnLeft}
            onToggleSettingsSide={toggleSettingsSide}
            onToggleSettings={() => setIsSettingsOpen(previous => !previous)}
            isSettingsOpen={isSettingsOpen}
            onOpenShare={() => setIsShareOpen(true)}
            isScreenshotOpen={isShareOpen}
          />
        }
      />
      <div className="flex min-h-0 flex-1">
        <div className="main-settings-row relative z-10 flex min-h-0 min-w-0 flex-1 overflow-hidden bg-ui-background text-ui-white">
          <div ref={screenshotRef} data-main-area className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-ui-background text-ui-white">
            {/* 툴바는 다른 화면처럼 메인 영역 바로 안에 둔다(PC 툴바 줄 규칙이 같이 걸리게, 2026-12-19). 검색창은 회원 표가 이 자리로 넣는다. */}
            {isAdmin && (
              <Toolbar>
                <ToolbarModeText page="ADMIN" label="MEMBER" showChevron menu={adminMenu('MEMBER')} />
                <div ref={setToolbarSearchTarget} className="ml-1 flex min-w-0 flex-1 items-center justify-end" />
              </Toolbar>
            )}
            <div className="flex min-h-0 flex-1 items-center justify-center">
            {isLoading ? (
              <p role="status" className="text-base text-ui-text">관리자 권한을 확인하는 중입니다.</p>
            ) : !isAdmin ? (
              <p className="text-center text-base text-ui-text">관리자 전용 페이지입니다.</p>
            ) : (
              <AdminMembers key={session!.userId} userId={session!.userId!} toolbarSearchContainer={toolbarSearchTarget} specialContainer={specialTarget} nicknameContainer={nicknameTarget} paginationContainer={paginationTarget} />
            )}
            </div>
            <DisclaimerFooter rightContent={<div ref={setPaginationTarget} className="flex h-7 shrink-0 items-end justify-end" />} />
          </div>
          {isAdmin && (
            <div className={`flex shrink-0 ${isSettingsOnLeft ? 'order-first' : ''}`}>
              <SettingsPanel
                pageLabel="Member"
                showPreferenceActions={false}
                isOpen={isSettingsOpen}
                onOpenChange={setIsSettingsOpen}
                isOnLeft={isSettingsOnLeft}
                sectionOrder={['adminManage']}
                sectionIconOverrides={{ adminManage: 'members' }}
                sectionLabelOverrides={{ adminManage: '회원 관리' }}
              >
                <SettingsPanelGroup section="adminManage">
                  <div className="settings-plain-content">
                    <div ref={setSpecialTarget} className="settings-ops-item h-[180px] text-sm" />
                    <div ref={setNicknameTarget} className="settings-ops-item h-[180px] text-sm" />
                  </div>
                </SettingsPanelGroup>
              </SettingsPanel>
            </div>
          )}
        </div>
      </div>
      {isShareOpen && (
        <ScreenshotModal
          onClose={() => setIsShareOpen(false)}
          onCopy={handleCopy}
          copyLabel={copyLabel}
          isCopying={copyStatus === 'copying'}
          screenshotTarget={screenshotRef.current}
        />
      )}
    </div>
  )
}
