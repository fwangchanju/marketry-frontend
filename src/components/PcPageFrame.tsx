import { type ReactNode } from 'react'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import PageInfoPanel from '@/components/PageInfoPanel'
import type { SettingsSectionIconName } from '@/components/SettingsSectionIcon'
import PcPageShell from '@/components/PcPageShell'
import Toolbar from '@/components/Toolbar'

// PC 화면의 공통 틀 — 바깥 껍데기(PcPageShell)에 툴바 줄·본문·하단 안내·정보 패널을 얹는다.
// 새 PC 화면은 이 틀에 toolbar와 본문만 넣는다. 그러면 오른쪽 버튼 묶음이 기본으로 따라오고, 화면마다 빠뜨릴 수 없다.
// 이 화면에 없는 기능만 끈다: 스크린샷을 찍을 수 없으면 noScreenshot을 켠다.
// 설정창이 있는 화면(MAP·GRAPH 등)은 설정 버튼과 설정창 배치가 따로 있어 아직 이 틀을 쓰지 않는다.
// 설정값이 없는 화면도 약관·프로필처럼 오른쪽에 정보 패널(PageInfoPanel)을 두고 아이콘 줄에 설정창 버튼을 둔다(2026-12-06 사용자 지시, CHART).
// 아이콘 줄 폭이 다른 화면과 같아야 상단 배너 자리도 같게 계산된다(AdBannerSlot이 이 줄의 왼쪽 끝을 잰다).
export default function PcPageFrame({ toolbar, infoPanel, children, noScreenshot = false, noFooter = false }: {
  toolbar: ReactNode
  infoPanel: { title: string; tabLabel: string; description: string; icon: SettingsSectionIconName }
  children: ReactNode
  noScreenshot?: boolean
  noFooter?: boolean
}) {
  return (
    <PcPageShell
      noScreenshot={noScreenshot}
      panelName="정보 패널"
      panel={({ isOpen, isOnLeft }) => <PageInfoPanel isOpen={isOpen} isOnLeft={isOnLeft} title={infoPanel.title} tabLabel={infoPanel.tabLabel} description={infoPanel.description} icon={infoPanel.icon} />}
    >
      <Toolbar>{toolbar}</Toolbar>
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-ui-background">{children}</div>
      {!noFooter && <DisclaimerFooter />}
    </PcPageShell>
  )
}
