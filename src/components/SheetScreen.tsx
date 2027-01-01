import { useEffect, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import { MineSetupBadgeLink, EmptyLogoMessage, EMPTY_MINE_MESSAGE } from '@/components/EmptyMessage'
import { FONT_BAR_MODE_STATUS } from '@/components/FontStyle'
import { MainLoadError, MainLoading } from '@/components/LoadState'
import PcPageShell from '@/components/PcPageShell'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import TaxonomyBadge from '@/components/TaxonomyBadge'
import ToolbarModeText from '@/components/ToolbarModeText'
import ToolbarSearchSlot from '@/components/ToolbarSearchSlot'
import { usePcPageShell } from '@/hooks/usePcPageShell'
import { usePageSetting } from '@/hooks/usePageSetting'
import { useIsLoggedIn } from '@/hooks/useSession'
import type { MarketDataState } from '@/markets/marketContract'
import { EmptyMessageAreaContext } from '@/utils/emptyMessageArea'
import type { sheetMenu } from '@/utils/marketMenu'
import { settingDefaultsFor } from '@/utils/settingDefaults'
import { profileSettingKey } from '@/utils/settingsSchema'
import type { TaxonomyKey } from '@/utils/taxonomyNames'
import { SettingItem, SettingItemFrame } from '@/components/settings/SettingItemParts'

// 표가 화면의 정해진 자리에 그리는 것들. 편집할 수 없으면 설정창 자리는 null이다.
export interface SheetSlots {
  toolbar: HTMLElement | null
  history: HTMLElement | null
  bulk: HTMLElement | null
  excel: HTMLElement | null
  reset: HTMLElement | null
  setCountLabel: (label: string | undefined) => void
}

// 설정창의 편집 항목. 변경 내역은 편집할 수 있으면 늘 있고 나머지는 시장·화면이 고른다.
export type SheetEditItem = 'bulk' | 'excel' | 'reset'

// 모든 시장의 GROUP·STOCK 화면 틀. 시장 이름을 보고 갈라지지 않고 넘겨받은 값만 그린다.
export default function SheetScreen({ page, label, menu, taxonomy, state, canEdit, editItems, readOnlyNote, publishControls, isCaptureReady, isMineEmpty, mineSetupPath, panel, children }: {
  page: 'GROUP' | 'STOCK'
  label: string
  menu: ReturnType<typeof sheetMenu>
  taxonomy: TaxonomyKey
  state: MarketDataState
  canEdit: boolean
  editItems: readonly SheetEditItem[]
  // 읽기 전용 안내 아래에 덧붙일 글(환산 기준 등).
  readOnlyNote: string | null
  // 관리자 탭의 MARKETRY 업데이트·롤백. 없으면 탭도 없다.
  publishControls: ReactNode | null
  isCaptureReady: boolean
  isMineEmpty: boolean
  mineSetupPath: string
  panel: Pick<ComponentProps<typeof SettingsPanel>, 'onSelectTaxonomy' | 'onRequestLogin' | 'snapshotTime' | 'onlyTaxonomy' | 'alsoTaxonomies' | 'withoutMiddle' | 'stockCountHint'>
  children: (slots: SheetSlots) => ReactNode
}) {
  const isStock = page === 'STOCK'
  // 내 기준 모드 강조 색(사용자 설정). 번호 배지와 모드 배지가 이 색을 따른다.
  const [mineStrongColor] = usePageSetting(profileSettingKey('mine', 'heatmap.strongIndustryColor'), settingDefaultsFor(useIsLoggedIn(), 'mine').strongIndustryColor)
  const [toolbar, setToolbar] = useState<HTMLDivElement | null>(null)
  const [history, setHistory] = useState<HTMLDivElement | null>(null)
  const [bulk, setBulk] = useState<HTMLDivElement | null>(null)
  const [excel, setExcel] = useState<HTMLDivElement | null>(null)
  const [reset, setReset] = useState<HTMLDivElement | null>(null)
  const [countLabel, setCountLabel] = useState<string | undefined>()
  // 안내 문구를 본문 영역 전체의 한가운데에 그리기 위한 기준 요소.
  const [emptyMessageArea, setEmptyMessageArea] = useState<HTMLElement | null>(null)
  const shell = usePcPageShell()
  const { mainRef } = shell
  useEffect(() => { setEmptyMessageArea(mainRef.current) }, [mainRef])
  const tabLabel = isStock ? '종목' : '그룹'
  const tabIcon = isStock ? 'stock-single' : 'industry'
  return (
    <PcPageShell
      shell={shell}
      // --sheet-accent: 표 밖(툴바)에 있는 필터 초기화 버튼이 쓰는 지금 모드의 색. MARKETRY는 비워 기본 청록을 쓴다.
      style={{ '--mine-accent': mineStrongColor, '--sheet-accent': taxonomy === 'MINE' ? mineStrongColor : taxonomy === 'KRX' ? 'var(--exchange-accent)' : undefined } as CSSProperties}
      screenshot={{
        captureReady: isCaptureReady,
        emptyPreview: isMineEmpty ? (
          <EmptyLogoMessage message={EMPTY_MINE_MESSAGE}>
            <MineSetupBadgeLink to={mineSetupPath} onClick={shell.share.close} />
          </EmptyLogoMessage>
        ) : undefined,
      }}
      panel={panelState => (
        <SettingsPanel
          {...panel}
          strongIndustryColor={mineStrongColor}
          pageLabel={isStock ? 'Stock' : 'Group'}
          // 고른 탭은 예전 이름(Sector)으로 이어서 기억한다.
          tabStorageName={isStock ? undefined : 'Sector'}
          sheetTabLabel={tabLabel}
          sheetTabIcon={tabIcon}
          // GROUP 화면에는 "n/n업종" 개수를 보이지 않는다(2026-11-15 사용자 결정). 종목 화면만 "n/n종목"을 보인다.
          stockCountLabel={isStock ? countLabel : undefined}
          // 저장·초기화는 기능 검토 전 임시 숨김. 재요청 시 새 버튼을 만들지 말고 이 옵션을 true로 바꿔 기존 버튼을 복원한다.
          showPreferenceActions={false}
          {...panelState}
          sectionOrder={publishControls === null ? ['sheet'] : ['sheet', 'adminOps']}
          taxonomyAtBottom
          taxonomy={taxonomy}
        >
          <SettingsPanelGroup section="sheet">
            {canEdit ? (
              <>
                <SettingItemFrame ref={setHistory} />
                {editItems.includes('bulk') && <SettingItemFrame ref={setBulk} />}
                {editItems.includes('excel') && <SettingItemFrame ref={setExcel} />}
                {editItems.includes('reset') && <SettingItemFrame ref={setReset} />}
              </>
            ) : (
              <div className="settings-empty-message"><span className="text-center">읽기 전용<br /><span className="text-ui-muted">{panel.alsoTaxonomies?.includes('MINE') === false ? null : '[내 기준] 모드만 쓰기 가능'}{readOnlyNote !== null && <><br />{readOnlyNote}</>}</span></span></div>
            )}
          </SettingsPanelGroup>
          {publishControls !== null && (
            <SettingsPanelGroup section="adminOps">
              <div className="settings-plain-content">
                <SettingItem title="MARKETRY 분류" description="내 기준을 MARKETRY로 업데이트·롤백">
                  <div className="max-w-full settings-control-inset">{publishControls}</div>
                </SettingItem>
              </div>
            </SettingsPanelGroup>
          )}
        </SettingsPanel>
      )}
    >
      <div className="main-toolbar mt-[3px] mb-[8px] flex h-7 w-full shrink-0 items-center justify-between bg-ui-background/70 text-sm font-bold text-ui-white">
        <div className="flex h-full shrink-0 items-center gap-2">
          <ToolbarModeText label={label} showChevron menu={menu} />
        </div>
        {/* 검색창(과 필터 초기화) — 표가 이 자리에 그린다. 돋보기 없이 왼쪽에 검색창을 늘 펼쳐 둔다(2026-12-23 사용자 결정). */}
        <ToolbarSearchSlot ref={setToolbar} />
        <div data-capture-fit className={`${FONT_BAR_MODE_STATUS} flex min-w-0 items-center justify-end text-ui-muted`}>
          <TaxonomyBadge taxonomy={taxonomy} strongIndustryColor={mineStrongColor} className="ml-2" />
        </div>
      </div>
      <EmptyMessageAreaContext.Provider value={emptyMessageArea}>
        <div className="flex min-h-0 flex-1">
          <div
            className={`flex min-h-0 min-w-0 flex-1 flex-col ${isStock ? '' : 'overflow-y-auto'}`}
            // 표의 강조 색(번호 배지·정렬·필터·선택한 줄)은 GROUP·STOCK 모두 모드 색을 쓴다(2027-01-01 사용자 결정). 거래소 색은 index.css의 data-sector-profile이 정한다.
            data-sector-profile={taxonomy === 'KRX' ? 'exchange' : undefined}
            style={taxonomy === 'MINE' ? { '--brand': mineStrongColor, '--brand-surface': `color-mix(in srgb, ${mineStrongColor} 60%, #0a0a0a)`, '--brand-surface-hover': 'color-mix(in srgb, var(--brand-surface) 80%, var(--brand))' } as CSSProperties : undefined}
          >
            {/* 자료를 기다리는 동안에는 본문 자리에 로딩 원만 보여 주고 툴바와 설정창은 그대로 둔다. */}
            {state.status === 'loading' ? <MainLoading />
              : state.status === 'error' ? <MainLoadError onRetry={state.retry} />
                : children({ toolbar, history, bulk, excel, reset, setCountLabel })}
          </div>
        </div>
      </EmptyMessageAreaContext.Provider>
      <DisclaimerFooter />
    </PcPageShell>
  )
}
