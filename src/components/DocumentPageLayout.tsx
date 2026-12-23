import { type ReactNode } from 'react'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import type { SettingsSectionIconName } from '@/components/SettingsSectionIcon'
import PcPageShell from '@/components/PcPageShell'
import PageInfoPanel from '@/components/PageInfoPanel'
import PageMainFrame from '@/components/PageMainFrame'
import Toolbar from '@/components/Toolbar'
import ToolbarModeText from '@/components/ToolbarModeText'
import MobileDocumentShell from '@/components/MobileDocumentShell'
import { useIsNarrowScreen } from '@/hooks/useIsNarrowScreen'
import { INFO_MENU_ITEMS, infoMenu } from '@/utils/marketMenu'

// 공개 문서도 다른 화면과 같은 헤더·계정·메뉴·툴바·하단 정보줄을 쓴다.
export default function DocumentPageLayout({ title, heading, children, panelIcon = 'document', panelDescription = 'MARKETRY 서비스 안내 문서입니다.' }: { title: string; heading: ReactNode; children: ReactNode; panelIcon?: SettingsSectionIconName; panelDescription?: string }) {
  const isNarrow = useIsNarrowScreen()
  // 가이드·약관 등 글 페이지는 배지에 꺽쇠를 두고 누르면 다른 글 페이지로 가는 목록을 연다.
  const isInfoTitle = INFO_MENU_ITEMS.some(item => item.label === title)
  // 좁은 화면은 설정창·고정 상단바가 없는 모바일 틀을 쓴다.
  if (isNarrow) return <MobileDocumentShell title={title} heading={heading}>{children}</MobileDocumentShell>

  return (
    <PcPageShell
      panelName="정보 패널"
      panel={({ isOpen, isOnLeft }) => <PageInfoPanel isOpen={isOpen} isOnLeft={isOnLeft} title="Info" tabLabel={title} description={panelDescription} icon={panelIcon} />}
    >
      <Toolbar>
        <ToolbarModeText page="INFO" label={title} showChevron={isInfoTitle} menu={isInfoTitle ? infoMenu(title) : undefined} />
      </Toolbar>
      {/* 공통 바깥 프레임 안에서 InfoDocument의 제목·구획·정보 행 양식을 사용한다. */}
      <PageMainFrame borderless
        className="p-0"
        heading={<div className="mx-auto w-full max-w-4xl">{heading}</div>}
      >
        {children}
      </PageMainFrame>
      <DisclaimerFooter />
    </PcPageShell>
  )
}
