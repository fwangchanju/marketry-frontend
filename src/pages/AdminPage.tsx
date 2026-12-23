import { useState } from 'react'
import AdminPageFrame from '@/components/AdminPageFrame'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import AdminMembers from '@/components/AdminMembers'
import { useSession } from '@/hooks/useSession'

// 관리자 전용 페이지 — 모든 사용자가 보는 MARKETRY 맵을 바꾸는 작업을 일반 작업 화면(Custom)과 떨어뜨려 둔다.
// 메인 영역은 회원 정보 조회. 운영 기능은 Custom, 미사용 설정은 Map의 관리자 전용 탭에 있다.
export default function AdminPage() {
  const { data: session } = useSession()
  // 설정창 항목은 회원 표가 그려 준다(검색·정렬·필터 상태가 표에 있어서) — 자리만 여기서 만든다.
  const [specialTarget, setSpecialTarget] = useState<HTMLElement | null>(null)
  const [nicknameTarget, setNicknameTarget] = useState<HTMLElement | null>(null)
  const [paginationTarget, setPaginationTarget] = useState<HTMLElement | null>(null)
  const [toolbarSearchTarget, setToolbarSearchTarget] = useState<HTMLElement | null>(null)

  return (
    <AdminPageFrame
      label="MEMBER"
      // 검색창과 쪽 번호는 회원 표가 이 자리로 넣는다.
      toolbarExtra={<div ref={setToolbarSearchTarget} className="ml-1 flex min-w-0 flex-1 items-center justify-end" />}
      footerRight={<div ref={setPaginationTarget} className="flex h-7 shrink-0 items-end justify-end" />}
      settingsPanel={panel => (
        <SettingsPanel
          pageLabel="Member"
          showPreferenceActions={false}
          {...panel}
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
      )}
    >
      <div className="flex min-h-0 flex-1 items-center justify-center">
        {session && <AdminMembers key={session.userId} userId={session.userId!} toolbarSearchContainer={toolbarSearchTarget} specialContainer={specialTarget} nicknameContainer={nicknameTarget} paginationContainer={paginationTarget} />}
      </div>
    </AdminPageFrame>
  )
}
