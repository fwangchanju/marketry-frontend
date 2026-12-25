import { useState } from 'react'
import AdminPageFrame from '@/components/AdminPageFrame'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import AdminMembers from '@/components/AdminMembers'
import { useSession } from '@/hooks/useSession'
import { SettingItemFrame } from '@/components/settings/SettingItemParts'
import ToolbarSearchSlot from '@/components/ToolbarSearchSlot'

// 관리자 MEMBER 화면(/admin/member) — 메인 영역에서 회원 정보를 조회한다.
export default function AdminMemberPage() {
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
      toolbarExtra={<ToolbarSearchSlot ref={setToolbarSearchTarget} />}
      footerRight={<div ref={setPaginationTarget} className="flex h-full shrink-0 items-end justify-end" />}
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
              <SettingItemFrame ref={setSpecialTarget} />
              <SettingItemFrame ref={setNicknameTarget} />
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
