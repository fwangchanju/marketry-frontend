import type { ReactNode } from 'react'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import PcPageShell, { type PcPanelState } from '@/components/PcPageShell'
import Toolbar from '@/components/Toolbar'
import ToolbarModeText from '@/components/ToolbarModeText'
import { useSession } from '@/hooks/useSession'
import { isAdminSession } from '@/utils/adminAccess'
import { adminMenu } from '@/utils/marketMenu'

// 관리자 페이지 다섯 개(STATS·MEMBER·BANNER·DEFAULT·MESSAGE)의 공통 틀 — 툴바 배지, 권한 안내, 하단 안내, 설정창 자리를 만든다.
// 화면에서 숨기는 것과 별개로 서버도 /api/admin/** 을 ADMIN만 허용한다. 관리자가 아니면 안내 문구만 보여 준다
// (자동으로 SUMMARY로 보내면 로그인이 끝나기 전에 잘못 쫓겨날 수 있다).
export default function AdminPageFrame({ label, children, settingsPanel, toolbarExtra, footerRight, before }: {
  label: Parameters<typeof adminMenu>[0]
  children: ReactNode
  settingsPanel: (state: PcPanelState) => ReactNode
  toolbarExtra?: ReactNode
  footerRight?: ReactNode
  before?: ReactNode
}) {
  const { data: session, isLoading } = useSession()
  const isAdmin = isAdminSession(session)
  return (
    <PcPageShell before={isAdmin && before} panel={isAdmin ? settingsPanel : undefined}>
      {isLoading ? (
        <p role="status" className="m-auto text-base text-ui-text">관리자 권한을 확인하는 중입니다.</p>
      ) : !isAdmin ? (
        <p className="m-auto text-center text-base text-ui-text">관리자 전용 페이지입니다.</p>
      ) : (
        <>
          {/* 툴바는 다른 화면처럼 메인 영역 바로 안에 둔다(PC 툴바 줄 규칙이 같이 걸리게, 2026-12-19). */}
          <Toolbar>
            <ToolbarModeText page="ADMIN" label={label} showChevron menu={adminMenu(label)} />
            {toolbarExtra}
          </Toolbar>
          {children}
        </>
      )}
      <DisclaimerFooter rightContent={footerRight} />
    </PcPageShell>
  )
}
