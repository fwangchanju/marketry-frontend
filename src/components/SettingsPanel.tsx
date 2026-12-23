import { readSettingStorage, writeSettingStorage } from '@/utils/settingsStorageGate'
import type { StockChartTrigger } from '@/hooks/useStockChart'
import { SlidingHighlight } from '@/components/SlidingHighlight'
import { currencyCode, type CurrencyUnit } from '@/utils/currencyUnit'
import { SUSPENDED_EXCLUDE_HINT, SUSPENDED_SECTOR_NAME } from '@/utils/protectedSector'
import { toCount } from '@/utils/format'
import { CountLabelWithBadge } from '@/components/KindBadge'
import ScrollArea from '@/components/ScrollArea'
import { Children, Fragment, createContext, isValidElement, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import type { DepthMetric } from '@/utils/heatmapTypes'
import { HINT_BUBBLE_CLASS } from '@/components/hintBubbleStyle'
import type { StockChangeDirection, StockChangeSectionState } from '@/markets/stockChangeFilter'
import { hexToHsl, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import HeatmapColorThresholdEditorPanel, { type ColorThresholdEditorProps } from '@/components/HeatmapColorThresholdEditorPanel'
import { SettingsMemberInfoButton, SettingsMemberInfoPopover } from '@/components/SettingsMemberInfo'
import SettingsSectionIcon, { type SettingsSectionIconName } from '@/components/SettingsSectionIcon'
import { SETTINGS_PANEL_TAB_ICON_CLASS, SettingsPanelHeader, SettingsPanelTabList } from '@/components/SettingsPanelChrome'
import SettingsDropdown from '@/components/SettingsDropdown'
import { CheckIcon, HistoryIcon, RefreshIcon, ReturnArrowIcon, NotSavedIcon } from '@/components/icons/AppIcons'
import type { MarketValueTierItem } from '@/types/api'
import { FONT_BAR_TIME_SHAPE } from '@/components/FontStyle'
import { ACCENT_PALETTE } from '@/utils/accentPalette'
import { TAXONOMY_SELECT_TITLE, TAXONOMY_NAMES, type TaxonomyKey } from '@/utils/taxonomyNames'
import { MARKET_MAP_SNAPSHOT_PLACEHOLDER_ISO, toSnapshotDateLabel, toSnapshotTimeOnlyLabel } from '@/utils/format'
import { useIsLoggedIn, useSession } from '@/hooks/useSession'
import { useLoginGate } from '@/hooks/useLoginGate'
import { useCustomPreferences } from '@/hooks/useCustomPreferences'
import { commitDrafts, discardDrafts, draftScopeOfKeyMap, useHasDraftForKeys, useHasDrafts, type DraftScope } from '@/utils/settingsDraft'
import { COLOR_SCALE_SETTING_KEY, isResettableSetting } from '@/utils/settingsSchema'
import { resetBrowserScreenSettings } from '@/utils/resetBrowserScreenSettings'
import { createDefaultColorScale } from '@/utils/heatmapColorScale'
import { colorScaleDraftSession } from '@/utils/colorScaleDraftSession'
import { MINE_COLOR_SETTING_KEYS, profileSettingKey, type SettingsProfile } from '@/utils/settingsSchema'
import Spinner from '@/components/Spinner'
import { REFRESH_FEEDBACK_MIN_DURATION_MS } from '@/utils/uiFeedback'
import { appAlert, appConfirm } from '@/utils/appDialogBus'
import { isAdminSession } from '@/utils/adminAccess'
import { exchangeNameOf } from '@/utils/markets'

export type SettingsPanelSectionId = 'custom' | 'composition' | 'industry' | 'stockDisplay' | 'adminOps' | 'adminManage' | 'adminBanner' | 'special' | 'graph'
const ADMIN_ONLY_SECTIONS: ReadonlySet<string> = new Set(['adminOps', 'adminManage', 'adminBanner'])
const SPECIAL_SECTIONS: ReadonlySet<string> = new Set(['special'])

interface SettingsPanelGroupProps {
  section: SettingsPanelSectionId
  children?: ReactNode
}

// 각 페이지가 자기 설정을 참조 탭 아래에 배치한다. SettingsPanel는 활성 탭의 그룹만 렌더링한다.
export function SettingsPanelGroup({ children }: SettingsPanelGroupProps) {
  return <>{children}</>
}
SettingsPanelGroup.displayName = 'SettingsPanelGroup'

// 제목 바로 아래에 항상 보이는 한 줄 설명 — 제목만으로 뜻이 안 와닿는 항목을 물음표 없이 이해하게 한다.
// 한 줄(16px) + 위 간격(4px)이라 높이를 20px로 계산해서 index.css의 탭 정렬 값을 맞춘다.
// dimmed: 그 항목의 토글이 꺼져 있을 때 제목 줄만 밝게 두고 설명과 조작부를 함께 옅게 한다(조작부는 호출부가 옅게 한다).
function SettingDescription({ children, dimmed = false }: { children: ReactNode; dimmed?: boolean }) {
  return <p className={`settings-description mt-1 max-w-full text-xs/4 font-medium text-ui-muted ${dimmed ? 'opacity-35' : ''}`}>{children}</p>
}

// 도움말 말풍선이 설정창 가장자리에서 띄우는 최소 간격.
const HELP_TOOLTIP_MARGIN = 6
const SETTINGS_LOAD_WAIT_MS = 4000
// 하단 업종 분류·좌우 이동 버튼·분류 선택 버튼 영역은 앞으로도 항상 같은 배경색을 사용한다.
const TAXONOMY_BACKGROUND_COLOR = 'var(--ui-panel)'

// 말풍선 폭은 가장 긴 줄에 맞춘다(w-max whitespace-pre) — 줄바꿈은 문구마다 \n(문자열) 또는 <br />(JSX)로 직접 정한다. 줄 하나가 설정창(18rem)
// 안에 들어와야 하니 한 줄을 23글자 안쪽으로 쓴다.
// 저장되지 않는 설정 항목의 제목 옆에 붙이는 표시(원에 사선). 올리면 저장되지 않는다고 알려 준다.
function SettingNotSavedMark({ hint = '저장되지 않습니다.\n새로고침하면 처음으로 돌아갑니다.' }: { hint?: string }) {
  return (
    <span
      role="img"
      aria-label="저장되지 않는 항목"
      data-hint={hint}
      className="ml-1 inline-flex h-4 w-4 shrink-0 items-center justify-center align-middle text-ui-muted"
    >
      <NotSavedIcon aria-hidden="true" strokeWidth={1.8} className="h-3.5 w-3.5" />
    </span>
  )
}

function SettingHelpBubble({ label, description }: { label: string; description: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const tooltipRef = useRef<HTMLSpanElement>(null)
  const [tooltipPosition, setTooltipPosition] = useState({ left: 8, top: 8 })

  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setIsOpen(false)
    }

    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [isOpen])

  useLayoutEffect(() => {
    if (!isOpen) return

    const updatePosition = () => {
      const anchor = buttonRef.current?.getBoundingClientRect()
      const tooltip = tooltipRef.current?.getBoundingClientRect()
      if (!anchor || !tooltip) return

      // 설정창 밖으로 나가지 않게 가둔다 — 아이콘 왼쪽 끝에 맞추되 설정창 오른쪽에 걸리면 안쪽으로 밀고, 아래에 자리가 모자라면 아이콘 위로 뒤집는다.
      const sidebar = buttonRef.current?.closest('[data-settings-panel]')?.getBoundingClientRect()
      const bounds = sidebar ?? { left: 0, right: window.innerWidth, top: 0, bottom: window.innerHeight }
      const margin = HELP_TOOLTIP_MARGIN
      const left = Math.max(bounds.left + margin, Math.min(anchor.left, bounds.right - tooltip.width - margin))
      let top = anchor.bottom + 4
      if (top + tooltip.height > bounds.bottom - margin) {
        const above = anchor.top - tooltip.height - 4
        top = above >= bounds.top + margin ? above : Math.max(bounds.top + margin, bounds.bottom - tooltip.height - margin)
      }
      setTooltipPosition({ left, top })
    }

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [isOpen])

  return (
    <>
    <span className="relative ml-1 inline-flex shrink-0 align-middle">
      <button
        ref={buttonRef}
        type="button"
        aria-label={`${label} 설명`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(open => !open)}
        onBlur={event => {
          if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) setIsOpen(false)
        }}
        className="inline-flex h-4 w-4 items-center justify-center border-0 bg-transparent p-0 text-ui-muted hover:text-brand focus-visible:text-brand focus-visible:outline focus-visible:outline-1"
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="8" cy="8" r="6.35" />
          <path d="M6.25 6.05a1.85 1.85 0 1 1 3.55.78c-.48.86-1.8 1.06-1.8 2.52" />
          <circle cx="8" cy="11.75" r="0.55" fill="currentColor" stroke="none" />
        </svg>
      </button>
      {isOpen && createPortal(
        <span
          ref={tooltipRef}
          role="tooltip"
          style={{ position: 'fixed', left: tooltipPosition.left, top: tooltipPosition.top }}
          className={`z-50 w-max whitespace-pre ${HINT_BUBBLE_CLASS}`}
        >
          {description}
        </span>,
        document.body,
      )}
    </span>
    </>
  )
}

// 설정 반영 때 설정창 전체에 로딩 화면을 잠깐 덮는 실행기 — 저장·되돌리기와 같은 로딩 화면을 하위 항목(색상 초기화 등)도 쓰게 한다.
const SettingsFeedbackContext = createContext<(action: () => void) => void>(action => action())

// 지금 설정창이 보여 주는 분류(MARKETRY·거래소·내 기준). 항목의 저장 이름을 이 분류의 이름으로 바꿔 변경 여부를 볼 때 쓴다.
const SettingsProfileContext = createContext<SettingsProfile | null>(null)
// 저장 아이콘이 있는 설정창(저장해야 반영되는 설정)에서만 변경 점을 보여 준다. 일본 지도처럼 바꾸는 즉시 저장되는 화면은 저장하지 않은 변경이 없고,
// 다른 화면에서 바꾼 임시값이 같은 이름의 항목에 점으로 새지 않게 한다.
const SettingsDraftDotsContext = createContext(true)
// 한국 설정 이름으로 적어 둔 항목의 변경 점을 다른 저장 이름(일본 지도 설정 등)으로 찾게 한다. 없으면 한국 설정 이름 그대로 본다.
const SettingsDraftKeyMapContext = createContext<Readonly<Record<string, string>> | null>(null)

// 저장하지 않은 변경이 있는 항목의 제목 오른쪽 위에 찍는 작은 점. 상단 저장 아이콘·분류 배지의 점과 같은 청록이고, 글자 옆이라 더 작다(4px).
// draftKeys는 그 항목이 쓰는 저장 이름이다. 분류별 저장 이름은 지금 분류 것만 본다.
function useSettingDraftDot(
  draftKeys: readonly string[],
  // 탭 목록은 아래 문맥 제공자 바깥에 있어 설정창이 값을 직접 넘긴다. 항목 제목은 문맥에서 읽는다.
  given?: { profile: SettingsProfile | null; dotsEnabled: boolean; keyMap: Readonly<Record<string, string>> | null },
) {
  const contextProfile = useContext(SettingsProfileContext)
  const contextDotsEnabled = useContext(SettingsDraftDotsContext)
  const contextKeyMap = useContext(SettingsDraftKeyMapContext)
  const profile = given ? given.profile : contextProfile
  const dotsEnabled = given ? given.dotsEnabled : contextDotsEnabled
  const keyMap = given ? given.keyMap : contextKeyMap
  const keys = keyMap
    ? draftKeys.map(key => keyMap[key] ?? MINE_COLOR_SETTING_KEYS[key] ?? key)
    : profile === null ? draftKeys : draftKeys.flatMap(key => [key, profileSettingKey(profile, key)])
  const hasDraft = useHasDraftForKeys(keys, keyMap ? undefined : profile ?? undefined)
  return dotsEnabled && hasDraft
}

// 설정창 탭에 속한 항목들의 저장 이름 — 항목 제목의 변경 점과 같은 이름이다. 탭 아이콘 우상단 점이 이 중 하나라도 바뀌었는지 본다.
const SECTION_DRAFT_KEYS: Partial<Record<SettingsPanelSectionId, readonly string[]>> = {
  composition: ['heatmap.tierRangeMinIndex', 'heatmap.tierRangeMaxIndex', 'heatmap.tierRangeMinValue', 'heatmap.tierRangeMaxValue', 'heatmap.sectorFilterEnabled', 'heatmap.excludedSectorKeys', 'heatmap.stockChangeBasis', 'heatmap.stockChangeDirection'],
  industry: ['heatmap.selectedMaxDepth', 'heatmap.sectorLevelEnabled', 'heatmap.activeDepthMetric', 'heatmap.depthMetricEnabled', 'heatmap.depthMetricMinIndex', 'heatmap.depthMetricMaxIndex', 'heatmap.topPickEnabled', 'heatmap.topPickDepth', 'heatmap.topPickCount'],
  stockDisplay: ['heatmap.boxSizeMarketCapRatio', 'heatmap.stockLabelEnabled', 'heatmap.stockLabelModeIndex', 'heatmap.decimalPlacesIndex'],
  special: ['heatmap.colorCustomOn', 'heatmap.colorScale', 'heatmap.strongIndustryColor'],
  graph: ['groupPage.depth', 'groupPage.graphMode', 'heatmap.avgChangeRateUseSimple'],
}

// 탭 아이콘 우상단의 저장 안 한 변경 점. 어느 탭을 고쳤는지 찾을 수 있게 한다.
function SettingTabDot({ sectionId, profile, dotsEnabled, keyMap }: { sectionId: SettingsPanelSectionId; profile: SettingsProfile | null; dotsEnabled: boolean; keyMap: Readonly<Record<string, string>> | null }) {
  const hasDraft = useSettingDraftDot(SECTION_DRAFT_KEYS[sectionId] ?? [], { profile, dotsEnabled, keyMap })
  if (!hasDraft) return null
  return (
    <>
      <span aria-hidden="true" className="absolute -right-[3px] -top-[1px] h-1.5 w-1.5 rounded-full bg-brand" />
      <span className="sr-only">, 저장하지 않은 변경 있음</span>
    </>
  )
}

function SettingChangeDot({ draftKeys }: { draftKeys: readonly string[] }) {
  if (!useSettingDraftDot(draftKeys)) return null
  return (
    <>
      <span aria-hidden="true" className="ml-[2px] inline-block h-1 w-1 shrink-0 translate-y-[3px] rounded-full bg-brand align-top" />
      <span className="sr-only">, 저장하지 않은 변경 있음</span>
    </>
  )
}

// 항목 제목. 번호는 CSS 자동 카운터(settings-section-num)가 그린다.
function SettingTitle({ className = '', draftKeys, children }: { className?: string; help?: boolean; draftKeys?: readonly string[]; children: string }) {
  return (
    <>
      <span className={`settings-section-num ${className}`}>{children}{draftKeys && <SettingChangeDot draftKeys={draftKeys} />}</span>
    </>
  )
}

const SETTINGS_SECTIONS: { id: SettingsPanelSectionId; label: string; icon: SettingsSectionIconName }[] = [
  // 종목 구성이 맨 앞이다(2026-12-09 사용자 결정 — 시가총액 범위·등락 방향을 박스 크기보다 자주 바꾼다. 11/19에는 종목 박스가 맨 앞이었다).
  // 탭 번호는 이 순서에서 만들어지므로 순서를 바꾸면 안내 말풍선의 번호도 따라간다.
  { id: 'composition', label: '종목 구성', icon: 'composition' },
  { id: 'stockDisplay', label: '종목 박스', icon: 'stock-display' },
  { id: 'industry', label: '그룹 분류', icon: 'industry' },
  // 공통 설정 탭 — 한국·일본·미국이 같이 쓰는 값(등락률 색상·강조 색상·종목 정보·종목 차트·종목 이동). 2026-12-09에 색상 탭을 없애고 이 자리로 옮겼다.
  { id: 'special', label: '공통 설정', icon: 'experiment' },
  { id: 'graph', label: '그래프', icon: 'bar-chart' },
  // 관리자 전용 탭 — 번호 참조가 있는 기존 설정은 순서를 유지한다.
  // SECTOR·STOCK 페이지의 MARKETRY 분류 업데이트·롤백 탭. 화면 이름은 어드민 페이지의 탭과 같은 "관리자"지만 서로 다른 페이지에 있어 한 설정창에 같이 뜨지 않는다.
  { id: 'adminOps', label: '관리자', icon: 'member' },
  { id: 'adminManage', label: '관리자', icon: 'member' },
  // SECTOR·STOCK 화면의 탭. 화면에 보이는 이름은 SheetScreen이 sheetTabLabel로 준다(SECTOR는 '섹터', STOCK은 '종목'). id는 브라우저에 저장된 값이라 바꾸지 않는다.
  { id: 'custom', label: '섹터·종목', icon: 'custom-edit' },
  // 배너 관리 전용 탭 — 기존 탭 번호를 바꾸지 않도록 뒤에 둔다.
  { id: 'adminBanner', label: '배너', icon: 'ad' },
]

// 탭 제목에는 숫자를 표시하지 않지만 안내 말풍선에는 설정 위치("탭 번호-항목 번호", 예: 3-1)를 표기한다.
// 탭 번호는 SETTINGS_SECTIONS 순서에서, 항목 번호는 SETTING_ITEM_POSITIONS의 탭 안 순서에서 만들어서
// 탭 순서나 항목 순서를 바꾸면 말풍선의 번호가 함께 바뀐다.
const SETTINGS_SECTION_NUMBERS = Object.fromEntries(
  SETTINGS_SECTIONS.map((section, index) => [section.id, index + 1]),
) as Record<SettingsPanelSectionId, number>

// 각 탭 안에서 항목이 놓인 순서(1부터).
type SettingItemId =
  | 'depthLevel' | 'depthMetric' | 'depthRange' | 'topPick'
  | 'marketValueRange' | 'excludeSector'
  | 'boxSize' | 'boxLabel' | 'decimalPlaces'
  | 'colorScale' | 'strongColor' | 'bannerList' | 'bannerUnpublished' | 'bannerEnded' | 'bannerRotation'

const SETTING_ITEM_POSITIONS: Partial<Record<SettingItemId, { section: SettingsPanelSectionId; item: number }>> = {
  marketValueRange: { section: 'composition', item: 1 },
  excludeSector: { section: 'composition', item: 2 },
  depthLevel: { section: 'industry', item: 1 },
  depthMetric: { section: 'industry', item: 2 },
  depthRange: { section: 'industry', item: 3 },
  boxSize: { section: 'stockDisplay', item: 1 },
  boxLabel: { section: 'stockDisplay', item: 2 },
  decimalPlaces: { section: 'stockDisplay', item: 3 },
  topPick: { section: 'industry', item: 4 },
  colorScale: { section: 'special', item: 1 },
  strongColor: { section: 'special', item: 2 },
  bannerList: { section: 'adminBanner', item: 1 },
  bannerUnpublished: { section: 'adminBanner', item: 2 },
  bannerEnded: { section: 'adminBanner', item: 3 },
  bannerRotation: { section: 'adminBanner', item: 4 },
}

// "2-1" 같은 설정 위치 번호.
const settingNumber = (id: SettingItemId) => {
  const position = SETTING_ITEM_POSITIONS[id]
  return position ? `${SETTINGS_SECTION_NUMBERS[position.section]}-${position.item}` : ''
}

interface ExcludedSector {
  sectorId: number
  sectorName: string
  // 이 업종(하위 업종 포함)에 속한 종목 수.
  stockCount: number | null
  // 상위 업종도 제외돼 있어 이 업종의 종목은 상위 업종 줄의 종목 수에 이미 들어 있다.
  coveredByParent: boolean
}

// 제외 업종 툴팁 — 맨 위에 `제외 업종`, 아래에 이름 전체 경로("대분류 > 중분류 > 소분류")를 보여 준다. 목록에서 이름이 말줄임표로 잘려도 여기서 전체를 읽을 수 있다.
const excludedSectorHint = (sectorName: string, coveredByParent: boolean, stockCount: number | null) =>
  `제외 그룹\n${sectorName}${coveredByParent ? '\n~~상위 그룹도 제외됨~~' : ''}${stockCount === 0 ? '\n~~현재 조건에서 제외되는 종목이 없습니다.~~' : ''}`

// checked가 꺼지면 라벨 텍스트도 같이 옅어져서, 꺼져있다는 게 스위치 색뿐 아니라 글자로도 드러난다.
export function ToggleSwitch({
  checked,
  onChange,
  label,
  labelSuffix,
  hint,
  disabled = false,
  bold = false,
  labelClassName = '',
  hideLabel = false,
  forceLabelWhite = false,
}: {
  checked: boolean
  onChange: () => void
  label: string
  // 라벨 바로 뒤(같은 왼쪽 그룹) 붙는 보조 콘텐츠 — 예: 제목 옆 "N/N종목" 표시.
  labelSuffix?: ReactNode
  hint?: string
  disabled?: boolean
  bold?: boolean
  labelClassName?: string
  // true면 라벨을 화면에 그리지 않고 스위치만 그린다(접근성용 aria-label은 label을 그대로 씀) —
  // 바깥에서 이미 같은 텍스트를 제목(예: "색상 범위")으로 보여주고 있어 중복 표시를 피할 때 쓴다.
  hideLabel?: boolean
  // true면 checked=false여도 라벨을 회색으로 옅게 하지 않고 흰색으로 그린다 — "동일 가중/시총 가중"처럼
  // OFF가 "꺼짐(비활성)"이 아니라 "다른 선택지가 켜짐"을 뜻하는 경우, label 자체가 항상 지금 선택된
  // 쪽을 나타내므로 checked 여부와 무관하게 항상 강조돼야 한다.
  forceLabelWhite?: boolean
  // 상위 설정과 같은 위계를 만들지 않을 작은 하위 옵션용 스위치.
  compact?: boolean
}) {
  // 라벨(+보조 콘텐츠)은 왼쪽에 모으고, 스위치는 justify-between으로 항상 이 줄의 우측 끝에 붙인다.
  return (
    <div className={`flex items-center justify-between gap-2 ${disabled ? 'opacity-35' : ''}`}>
      {!hideLabel && (
        <span className="flex min-w-0 items-center gap-2">
          <span
            className={`${labelClassName} ${bold ? 'font-bold' : ''} ${forceLabelWhite || checked ? 'text-ui-white' : 'text-ui-muted'}`}
          >
            {label}
          </span>
          {labelSuffix}
          {hint && <span className="text-[10.5px] text-ui-muted">{hint}</span>}
        </span>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onChange}
        disabled={disabled}
        className={`relative -mr-1.5 h-3.5 w-[26px] shrink-0 appearance-none rounded-full border-0 p-0 shadow-none ${checked ? 'bg-brand-surface' : 'bg-ui-control'} ${disabled ? 'cursor-not-allowed' : ''}`}
      >
        <span
          className={`absolute top-1/2 left-[2px] h-2.5 w-2.5 -translate-y-1/2 rounded-full ${checked ? 'translate-x-3 bg-ui-white' : 'translate-x-0 bg-ui-white opacity-70'}`}
        />
      </button>
    </div>
  )
}

// 뎁스 범위 슬라이더 인덱스는 뎁스에 직접 대응한다(0=대분류, 1=중분류, 2=소분류, ...).
const DEPTH_LABELS = ['대분류', '중분류', '소분류']

// 활성화는 제목 오른쪽 토글, 슬라이더는 표시할 개수만 선택한다.
const TOP_PICK_COUNT_OPTIONS: { key: '1' | '2' | '3'; label: string }[] = [
  { key: '1', label: '1개' },
  { key: '2', label: '2개' },
  { key: '3', label: '3개' },
]

// 그룹 탭에는 이 중 하나만 표시한다.
const GRAPH_TAB_METRIC_OPTIONS: { key: DepthMetric; label: string }[] = [
  { key: 'weightedAvgChangeRate', label: '시총 가중 등락률' },
  { key: 'simpleAvgChangeRate', label: '동일 가중 등락률' },
  { key: 'upDownCount', label: '상승/하락 종목 수' },
  { key: 'marketValue', label: '그룹 시가총액 합계' },
]

// 박스 내 표기 방식은 라디오형 세그먼트 컨트롤로 표시한다.
const STOCK_LABEL_MODE_LABELS = ['종목명', '등락률', '모두']

// 등락률 소수점 슬라이더 라벨 — 인덱스 그대로 소수점 자릿수(toPctSigned의 decimalPlaces 인자, 0=정수).
const DECIMAL_PLACES_LABELS = ['0%', '0.0%', '0.00%']

// 범위 슬라이더 핸들 안의 화살표. 업종 분류 세로 손잡이(StairChevron)의 꺽쇠를 옆으로 눕힌 모양이다.
function ChevronGlyph({ direction, outward = false }: { direction: 'left' | 'right'; outward?: boolean }) {
  // outward: 핸들(원) 안에서 꺽쇠를 바깥쪽(왼쪽 화살표는 왼쪽, 오른쪽 화살표는 오른쪽)으로 2px 옮긴다.
  const shift = outward ? (direction === 'left' ? '-translate-x-[2px]' : 'translate-x-[2px]') : ''
  return (
    <svg viewBox="0 0 6 10" className={`h-2 shrink-0 ${shift}`} aria-hidden="true">
      <path
        d={direction === 'left' ? 'M5 1 1 5l4 4' : 'M1 1l4 4-4 4'}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// 설정창이 열리고 닫힐 때의 애니메이션 길이(ms) — index.css의 settings-panel-* 애니메이션 시간(1s)과 같아야 한다.
const SIDEBAR_ANIMATION_MS = 1000

// 업종 분류 세로 손잡이와 같은 단색 청록 모양이다.
const RANGE_HANDLE_CLASS =
  'pointer-events-none absolute top-1/2 flex h-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center box-border rounded-full border-0 bg-brand text-ui-surface touch-none'

// 섹션 전체가 막혔을 때의 안내 말풍선은 섹션 아래 끝이 아니라 마우스 커서 바로 옆에 띄운다 —
// 섹션이 높아도 안내가 컨트롤에서 멀어지지 않는다. x·y는 마우스의 화면 좌표이고, bounds는 말풍선이 나가면 안 되는 설정창의 화면 위치다.
interface CursorHint {
  x: number
  y: number
  bounds: { left: number; right: number; top: number; bottom: number }
}
// 말풍선이 설정창 가장자리에서 띄우는 최소 간격.
const BUBBLE_MARGIN = 8
const cursorHintFrom = (e: ReactPointerEvent<HTMLElement>): CursorHint => {
  const sidebar = e.currentTarget.closest('[data-settings-panel]')?.getBoundingClientRect()
  const bounds = sidebar
    ? { left: sidebar.left, right: sidebar.right, top: sidebar.top, bottom: sidebar.bottom }
    : { left: 0, right: window.innerWidth, top: 0, bottom: window.innerHeight }
  return { x: e.clientX, y: e.clientY, bounds }
}
function CursorHintBubble({ hint, children }: { hint: CursorHint; children: ReactNode }) {
  const bubbleRef = useRef<HTMLDivElement>(null)
  // 마우스 오른쪽 아래에 띄우되 설정창 밖으로 나가지 않게 한다. 오른쪽에 자리가 모자라면 왼쪽으로 밀고, 아래에 모자라면 마우스 위로 뒤집는다.
  // 크기를 잰 뒤 DOM 위치만 직접 고치므로(상태를 다시 설정하지 않는다) 마우스가 움직여도 화면이 튀지 않는다.
  useLayoutEffect(() => {
    const el = bubbleRef.current
    if (!el) return
    const { width, height } = el.getBoundingClientRect()
    const { bounds } = hint
    const left = Math.max(bounds.left + BUBBLE_MARGIN, Math.min(hint.x + 12, bounds.right - BUBBLE_MARGIN - width))
    let top = hint.y + 16
    if (top + height > bounds.bottom - BUBBLE_MARGIN) {
      top = hint.y - height - 8
    }
    top = Math.max(bounds.top + BUBBLE_MARGIN, Math.min(top, bounds.bottom - BUBBLE_MARGIN - height))
    el.style.left = `${left}px`
    el.style.top = `${top}px`
  })
  // 설정창 안에 그리면 위치 지정(relative)된 아래 항목의 제목·버튼이 말풍선 위로 올라오므로, 화면 맨 바깥(body)에 고정 위치로 그린다.
  // 줄바꿈은 문구마다 <br />로 직접 정하고(w-max whitespace-nowrap), 한글이 중간에서 끊기지 않게 "활성화됩니다." 같은 끝 문구는
  // 공백을 &nbsp;로 묶어 둔다.
  return createPortal(
    <div
      ref={bubbleRef}
      role="status"
      style={{ position: 'fixed', left: 0, top: 0 }}
      className={`pointer-events-none z-50 w-max whitespace-nowrap ${HINT_BUBBLE_CLASS}`}
    >
      {children}
    </div>,
    document.body,
  )
}

// 막힌 컨트롤을 누르면 그 자리에서 왜 안 되는지 말풍선으로 알려 준다(커서가 벗어나면 사라진다). showOnHover를 주면 마우스를 올린 동안에도 커서를 따라 보여 준다.
// 막힌 영역 위에 투명한 덮개를 얹는 방식은 상위 업종 강조가 막혔을 때와 같다 — 덮개를 얹을 부모는 relative여야 한다.
function BlockedClickHint({ className, showOnHover = false, children }: { className: string; showOnHover?: boolean; children: ReactNode }) {
  const [hint, setHint] = useState<CursorHint | null>(null)
  return (
    <>
      <span
        aria-hidden="true"
        className={`absolute z-10 cursor-not-allowed ${className}`}
        onPointerDown={e => {
          e.preventDefault()
          setHint(cursorHintFrom(e))
        }}
        onPointerMove={showOnHover ? e => setHint(cursorHintFrom(e)) : undefined}
        onPointerLeave={() => setHint(null)}
      />
      {hint && <CursorHintBubble hint={hint}>{children}</CursorHintBubble>}
    </>
  )
}

// 계단식 업종 칸(업종 분류 깊이·지표 표시 단계가 같이 쓴다) — 대분류·중분류(▸)·소분류(▸▸)를 지도 업종 헤더 모양(칸 18px, 간격 3px)으로 쌓고 꺾인 선으로 잇는다.
// 칸과 배지는 고르는 버튼이 아니라 상태 표시이고, 고르는 건 오른쪽 세로 트랙(STAIR_RAIL 폭)의 손잡이가 맡는다.
// 3단계가 항목 안(제목 위에서 아래 구분선까지 115px)에 들어간다.
const STAIR_ROW = 25
const STAIR_GAP = 6
const STAIR_STEP = 14
const STAIR_RAIL = 16
const stairCenterOf = (index: number) => index * (STAIR_ROW + STAIR_GAP) + STAIR_ROW / 2
// 세로 트랙 위 포인터 높이에서 가리키는 칸 번호(범위 밖이면 그대로 둔다 — 선택할 수 없는 칸을 가리키는지 알아내는 데 쓴다).
const stairRawIndex = (rect: DOMRect, clientY: number) => Math.round((clientY - rect.top - STAIR_ROW / 2) / (STAIR_ROW + STAIR_GAP))
const stairHeight = (count: number) => count * STAIR_ROW + (count - 1) * STAIR_GAP

function StairChevron({ direction, className = '' }: { direction: 'up' | 'down'; className?: string }) {
  return (
    <svg viewBox="0 0 10 6" className={`w-2 ${className}`}>
      <path d={direction === 'up' ? 'M1 5l4-4 4 4' : 'M1 1l4 4 4-4'} fill="none" stroke="var(--ui-surface)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// litFrom~litTo(포함)의 칸은 배경이 강조색으로 켜지고 나머지는 흐려진다. 선택할 수 없는 칸(maxSelectableIndex 아래)은 더 흐리고 blockedHint(말풍선)를 단다.
function StairRows({
  labels,
  litFrom,
  litTo,
  maxSelectableIndex,
  blockedHint,
  valueLabel,
  selectedIndex,
  selectedThroughIndex,
  dimUnselectedRows = false,
  railWidth = STAIR_RAIL,
}: {
  labels: string[]
  litFrom: number
  litTo: number
  maxSelectableIndex: number
  blockedHint: (label: string) => string
  // 켜진 칸의 배지 옆에 덧붙이는 값 글자(지표 표시 단계에 덧붙일 지표 이름).
  valueLabel?: string
  // 레일에서 현재 선택한 단계. 선택 행은 기본 칸보다 한 단계 밝게 표시한다.
  selectedIndex?: number
  // 누적 선택에서 선택 단계까지의 앞선 단계도 선택 배경으로 표시한다.
  selectedThroughIndex?: number
  // 단일 단계 선택에서는 현재 선택되지 않은 단계 선택 영역 전체를 흐리게 표시한다.
  dimUnselectedRows?: boolean
  railWidth?: number
}) {
  return (
    <>
      {labels.map((label, index) => {
        const blocked = index > maxSelectableIndex
        const selected = selectedIndex === index || (selectedThroughIndex !== undefined && index <= selectedThroughIndex)
        const lit = index >= litFrom && index <= litTo
        const unselected = dimUnselectedRows ? !selected : !lit
        const rowOpacity = blocked ? 0.1 : unselected ? 0.7 : 1
        const top = index * (STAIR_ROW + STAIR_GAP)
        const left = index * STAIR_STEP
        const mark = index === 0 ? null : index === 1 ? '▸ ' : (
          <>
            <span style={{ letterSpacing: '-0.15em', paddingRight: '0.15em' }}>{'▸'.repeat(index)}</span>{' '}
          </>
        )
        return (
          <Fragment key={label}>
            {index > 0 && (
              <span
                aria-hidden="true"
                className="absolute rounded-bl-[3px] border-0 border-b-2 border-l-2 border-solid border-ui-border"
                style={{ left: left - STAIR_STEP + 8, top: top - STAIR_GAP, width: STAIR_STEP - 8, height: STAIR_GAP + STAIR_ROW / 2, opacity: rowOpacity }}
              />
            )}
            <div
              data-hint={blocked ? blockedHint(label) : undefined}
              className={`absolute flex items-center rounded-[4px] ${selected ? 'bg-ui-control-hover' : 'bg-ui-control'} text-left text-[12px] font-bold leading-none text-ui-white`}
              style={{ left, top, width: `calc(100% - ${left + railWidth}px)`, height: STAIR_ROW, opacity: rowOpacity }}
            >
              <span className="settings-depth-level-badge ml-[2.5px] whitespace-nowrap rounded-[4px] px-1.5 leading-[20px]">
                {mark}{label}
              </span>
              {valueLabel && lit && !blocked && <span className="ml-2.5 truncate text-[13px] font-medium">{valueLabel}</span>}
            </div>
          </Fragment>
        )
      })}
    </>
  )
}

const STAIR_HANDLE_BASE =
  'absolute left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-0'

// 업종 단계 선택은 모두 오른쪽 레일로 한다. 맵 깊이는 누적, 그래프·상위 업종 강조는 단일 단계로 고른다.
function DepthStairSelect({
  depth,
  labels,
  label,
  onChange,
  disabled = false,
  maxSelectableIndex,
  single = false,
  blockedHint = label => `현재 분류에는\n${label} 단계가 없습니다.`,
}: {
  depth: number
  labels: string[]
  label: string
  onChange: (index: number) => void
  disabled?: boolean
  maxSelectableIndex: number
  // true면 각 단계 눈금을 표시해 하나의 단계를 고른다(그래프·상위 업종 강조). 기본은 맵에서 깊이를 누적 조절한다.
  single?: boolean
  blockedHint?: (label: string) => string
}) {
  const last = labels.length - 1
  const railRef = useRef<HTMLDivElement>(null)
  // 선택할 수 없는 깊은 칸 높이에 포인터가 있으면 트랙에 이유 말풍선을 단다(손잡이를 그쪽으로 끌어도 안 움직이는 이유).
  // 말풍선은 같은 마우스 움직임에서 곧바로 떠야 하므로(상태로 두면 다음 움직임에야 반영된다) data-hint를 DOM에 바로 쓴다.
  const updateHint = (clientY: number) => {
    const rail = railRef.current
    if (!rail) return
    const raw = stairRawIndex(rail.getBoundingClientRect(), clientY)
    if (raw > maxSelectableIndex && raw <= last) rail.dataset.hint = blockedHint(labels[raw])
    else delete rail.dataset.hint
  }
  const pickByPointer = (clientY: number) => {
    if (disabled) return
    const rect = railRef.current?.getBoundingClientRect()
    if (!rect) return
    const raw = stairRawIndex(rect, clientY)
    const next = Math.max(0, Math.min(maxSelectableIndex, raw))
    if (next !== depth - 1) onChange(next)
  }
  return (
    <div
      role="group"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={`relative ${disabled ? 'pointer-events-none' : ''}`}
      style={{ height: stairHeight(labels.length) }}
    >
      <StairRows
        railWidth={0}
        labels={labels}
        litFrom={0}
        litTo={single ? last : depth - 1}
        maxSelectableIndex={maxSelectableIndex}
        blockedHint={blockedHint}
        selectedIndex={depth - 1}
        selectedThroughIndex={single ? undefined : depth - 1}
        dimUnselectedRows
      />
      <div
          ref={railRef}
          className="group absolute -right-[20px] top-0 h-full cursor-pointer touch-none"
          style={{ width: STAIR_RAIL }}
          onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId)
            updateHint(e.clientY)
            pickByPointer(e.clientY)
          }}
          onPointerMove={e => {
            updateHint(e.clientY)
            if (e.currentTarget.hasPointerCapture(e.pointerId)) pickByPointer(e.clientY)
          }}
          onPointerLeave={e => { delete e.currentTarget.dataset.hint }}
        >
          <span className="pointer-events-none absolute left-[6px] w-[4px] rounded-full bg-ui-border" style={{ top: stairCenterOf(0), height: stairCenterOf(last) - stairCenterOf(0) }} />
          <span className="pointer-events-none absolute left-[6px] w-[4px] rounded-full bg-brand" style={{ top: stairCenterOf(0), height: single ? 0 : stairCenterOf(depth - 1) - stairCenterOf(0) }} />
          <span
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-label={label}
            aria-disabled={disabled || undefined}
            aria-orientation="vertical"
            aria-valuemin={1}
            aria-valuemax={maxSelectableIndex + 1}
            aria-valuenow={depth}
            aria-valuetext={labels[depth - 1]}
            onKeyDown={e => {
              if (disabled) return
              if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); onChange(Math.max(0, depth - 2)) }
              else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); onChange(Math.min(maxSelectableIndex, depth)) }
            }}
            className={`${STAIR_HANDLE_BASE} size-3 bg-brand`}
            style={{ top: stairCenterOf(depth - 1) }}
          />
      </div>
    </div>
  )
}

// 지표 표시 단계 — 업종 분류 깊이와 같은 계단 칸에 손잡이 둘(위 ︿ = 시작 단계, 아래 ﹀ = 끝 단계)을 둔다. 두 손잡이 사이(포함)의 칸이 켜진다.
// 두 손잡이가 같은 칸에 모이면 ︿﹀가 함께 든 알약 하나로 그리고, 그때는 처음 움직이는 방향(위/아래)으로 어느 쪽을 잡았는지 정한다.
function DepthStairRange({
  minIndex,
  maxIndex,
  labels,
  onChange,
  disabled = false,
  maxSelectableIndex,
  blockedHint,
  valueLabel,
}: {
  minIndex: number
  maxIndex: number
  labels: string[]
  onChange: (minIndex: number, maxIndex: number) => void
  disabled?: boolean
  maxSelectableIndex: number
  blockedHint: string
  // 켜진 칸마다 배지 옆에 보이는 값(3-2) 업종 지표에서 고른 이름).
  valueLabel?: string
}) {
  const last = labels.length - 1
  const railRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<'min' | 'max' | null>(null)
  const updateHint = (clientY: number) => {
    const rail = railRef.current
    if (!rail) return
    const raw = stairRawIndex(rail.getBoundingClientRect(), clientY)
    if (raw > maxSelectableIndex && raw <= last) rail.dataset.hint = blockedHint
    else delete rail.dataset.hint
  }
  const indexFromPointer = (clientY: number) => {
    const rect = railRef.current?.getBoundingClientRect()
    if (!rect) return minIndex
    const raw = stairRawIndex(rect, clientY)
    return Math.max(0, Math.min(maxSelectableIndex, raw))
  }
  const apply = (index: number) => {
    if (disabled) return
    let which = dragRef.current
    if (!which) {
      if (index < minIndex) which = 'min'
      else if (index > maxIndex) which = 'max'
      else return
      if (minIndex === maxIndex) dragRef.current = which
    }
    if (which === 'min') onChange(Math.min(index, maxIndex), maxIndex)
    else onChange(minIndex, Math.max(index, minIndex))
  }
  const merged = minIndex === maxIndex
  const handleKeys = (which: 'min' | 'max') => (e: React.KeyboardEvent) => {
    if (disabled) return
    const delta = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : 0
    if (!delta) return
    e.preventDefault()
    if (which === 'min') onChange(Math.max(0, Math.min(minIndex + delta, maxIndex)), maxIndex)
    else onChange(minIndex, Math.max(minIndex, Math.min(maxIndex + delta, maxSelectableIndex)))
  }
  const handleStyle = (index: number) => ({ top: stairCenterOf(index) })
  const singleClass = `${STAIR_HANDLE_BASE} size-3 bg-brand`
  return (
    <div
      role="group"
      aria-label="지표 표시 단계"
      aria-disabled={disabled || undefined}
      className={`relative ${disabled ? 'cursor-not-allowed' : ''}`}
      style={{ height: stairHeight(labels.length) }}
    >
      <StairRows railWidth={0} labels={labels} litFrom={minIndex} litTo={maxIndex} maxSelectableIndex={maxSelectableIndex} blockedHint={() => blockedHint} valueLabel={valueLabel} />
      <div
        ref={railRef}
        className={`group absolute -right-[20px] top-0 h-full touch-none ${disabled ? 'pointer-events-none' : 'cursor-pointer'}`}
        style={{ width: STAIR_RAIL }}
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId)
          updateHint(e.clientY)
          const index = indexFromPointer(e.clientY)
          dragRef.current = minIndex === maxIndex ? null : index <= (minIndex + maxIndex) / 2 ? 'min' : 'max'
          apply(index)
        }}
        onPointerMove={e => {
          updateHint(e.clientY)
          if (e.currentTarget.hasPointerCapture(e.pointerId)) apply(indexFromPointer(e.clientY))
        }}
        onPointerLeave={e => { delete e.currentTarget.dataset.hint }}
        onPointerUp={() => { dragRef.current = null }}
      >
        <span className="pointer-events-none absolute left-[6px] w-[4px] rounded-full bg-ui-border" style={{ top: stairCenterOf(0), height: stairCenterOf(last) - stairCenterOf(0) }} />
        <span className="pointer-events-none absolute left-[6px] w-[4px] rounded-full bg-brand" style={{ top: stairCenterOf(minIndex), height: stairCenterOf(maxIndex) - stairCenterOf(minIndex) }} />
        {merged ? (
          <span
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-label="지표 표시 단계"
            aria-disabled={disabled || undefined}
            aria-valuetext={labels[minIndex]}
            onKeyDown={e => {
              if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') handleKeys('min')(e)
              else handleKeys('max')(e)
            }}
            className={`${STAIR_HANDLE_BASE} h-6 w-3 flex-col gap-2 bg-brand`}
            style={handleStyle(minIndex)}
          >
            <StairChevron direction="up" />
            <StairChevron direction="down" />
          </span>
        ) : (
          <>
            <span role="slider" tabIndex={disabled ? -1 : 0} aria-disabled={disabled || undefined} aria-label="지표 표시 시작 단계" aria-valuetext={labels[minIndex]} onKeyDown={handleKeys('min')} className={`${singleClass} z-10`} style={handleStyle(minIndex)}>
              <StairChevron direction="up" className="-translate-y-[2px]" />
            </span>
            <span role="slider" tabIndex={disabled ? -1 : 0} aria-disabled={disabled || undefined} aria-label="지표 표시 끝 단계" aria-valuetext={labels[maxIndex]} onKeyDown={handleKeys('max')} className={`${singleClass} z-20`} style={handleStyle(maxIndex)}>
              <StairChevron direction="down" className="translate-y-[2px]" />
            </span>
          </>
        )}
      </div>
    </div>
  )
}

// 업종 단계(대/중/소분류) 텍스트 선택 — 업종 분류 깊이(3-1)보다 깊거나 분류에 없는 단계는 비활성이고,
// 올리거나 누르면 이유를 커서 옆 말풍선으로 알려준다.
// 양쪽 끝에 핸들이 있으면 전체 구간 다 보여주고, 핸들을 안쪽으로 옮기면 그 구간(포함) 밖은 제외된다.
// 두 핸들은 서로를 지나칠 수 없다(겹치는 건 허용 — 그러면 그 한 칸만 표시).
function RangeSlider({
  minIndex,
  maxIndex,
  steps,
  labels,
  minAriaLabel,
  maxAriaLabel,
  onChange,
  disabled = false,
  maxSelectableIndex,
  limitReason,
  disabledReason,
  labelsAbove = false,
  showTicks = false,
  minGap = 0,
}: {
  minIndex: number
  maxIndex: number
  steps: number
  labels: string[]
  minAriaLabel: string
  maxAriaLabel: string
  onChange: (minIndex: number, maxIndex: number) => void
  disabled?: boolean
  // 눈금은 전부 보여주되, 실제로 이동할 수 있는 마지막 인덱스만 제한한다.
  maxSelectableIndex?: number
  limitReason?: ReactNode
  disabledReason?: ReactNode
  labelsAbove?: boolean
  showTicks?: boolean
  // 두 핸들 사이에 남겨야 하는 칸 수. 눈금이 금액 한 점인 시가총액 범위는 한 칸이라도 남아야 한다.
  minGap?: number
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [limitHintVisible, setLimitHintVisible] = useState(false)
  const [hintPos, setHintPos] = useState<CursorHint | null>(null)
  // 끌고 있는 동안은 핸들이 손을 늦게 따라오지 않도록 아주 짧게, 눌러서 옮길 때는 0.3초 동안 미끄러진다.
  const sliderSteps = Math.max(steps, 1)
  const selectableMaxIndex = Math.min(sliderSteps, maxSelectableIndex ?? sliderSteps)

  // 핸들 버튼은 순전히 시각적 표시일 뿐, 실제 클릭/드래그는 트랙 전체가 받는다 — 두 핸들이 겹치면
  // DOM상 나중에 그려지는 쪽(max)이 항상 클릭을 가로채 반대쪽 핸들을 못 잡는 문제를 이렇게 피한다.
  // 클릭 지점이 두 핸들의 중점보다 왼쪽이면 min을, 오른쪽이면 max를 그 위치로 옮긴다.
  //
  // 포인터가 실제로 움직였으면(threshold 이상) "드래그"로 보고 범위를 조정하고, 움직임 없이 그냥
  // 뗐으면("클릭") 가까운 핸들을 그 위치로 옮긴다. 기능 전체의 켜기/끄기는 별도 토글이 담당한다.
  const CLICK_MOVE_THRESHOLD = 4
  const startDrag = (e: React.PointerEvent) => {
    if (disabled) {
      if (disabledReason) setLimitHintVisible(true)
      return
    }
    e.preventDefault()
    const track = trackRef.current
    if (!track) return
    const rect = track.getBoundingClientRect()
    const rawIndexFromClientX = (clientX: number) => {
      const inset = 8
      const usableWidth = Math.max(0, rect.width - inset * 2)
      const ratio = usableWidth > 0 ? Math.min(1, Math.max(0, (clientX - rect.left - inset) / usableWidth)) : 0
      return Math.round(ratio * sliderSteps)
    }
    const selectableIndexFromClientX = (clientX: number) => Math.min(rawIndexFromClientX(clientX), selectableMaxIndex)
    // 바깥쪽 뎁스는 현재 선택 가능한 상한에서 멈춘다.
    const dragIndexFromClientX = (clientX: number) => {
      const index = selectableIndexFromClientX(clientX)
      return Math.min(selectableMaxIndex, index)
    }
    const which: 'min' | 'max' = dragIndexFromClientX(e.clientX) <= (minIndex + maxIndex) / 2 ? 'min' : 'max'
    const startX = e.clientX
    let dragged = false
    const handleMove = (ev: PointerEvent) => {
      if (!dragged && Math.abs(ev.clientX - startX) < CLICK_MOVE_THRESHOLD) return
      dragged = true
      const index = dragIndexFromClientX(ev.clientX)
      if (which === 'min') onChange(Math.max(0, Math.min(index, maxIndex - minGap)), maxIndex)
      else onChange(minIndex, Math.min(selectableMaxIndex, Math.max(index, minIndex + minGap)))
    }
    const handleUp = (ev: PointerEvent) => {
      document.removeEventListener('pointermove', handleMove)
      document.removeEventListener('pointerup', handleUp)
      if (dragged) return
      // 움직이지 않고 뗐다 = 클릭. 가까운 핸들을 그 자리로 옮긴다.
      const index = dragIndexFromClientX(ev.clientX)
      if (which === 'min') onChange(Math.max(0, Math.min(index, maxIndex - minGap)), maxIndex)
      else onChange(minIndex, Math.min(selectableMaxIndex, Math.max(index, minIndex + minGap)))
    }
    document.addEventListener('pointermove', handleMove)
    document.addEventListener('pointerup', handleUp)
  }

  // 데이터가 얕아서 steps가 minIndex/maxIndex(기본값 등으로 미리 정해진 값)보다 작아질 수 있다 —
  // 그대로 두면 핸들이 트랙 밖(100% 너머)으로 밀려나므로 표시 위치만 안전하게 클램프한다.
  const minPct = (Math.min(minIndex, selectableMaxIndex) / sliderSteps) * 100
  const maxPct = (Math.min(maxIndex, selectableMaxIndex) / sliderSteps) * 100
  const blockedStartPct = ((selectableMaxIndex + 0.5) / sliderSteps) * 100
  const labelSteps = Math.max(labels.length - 1, 1)
  const visibleReason = disabled ? disabledReason : limitReason

  return (
    <div
      className={`relative isolate ${labelsAbove ? 'flex flex-col' : ''}`}
      onPointerEnter={e => {
        setHintPos(cursorHintFrom(e))
        if (disabled && disabledReason) setLimitHintVisible(true)
      }}
      onPointerMove={e => setHintPos(cursorHintFrom(e))}
      onPointerLeave={() => setLimitHintVisible(false)}
    >
      <div
        ref={trackRef}
        className={`relative h-4 w-full ${disabled ? 'cursor-not-allowed opacity-35' : 'cursor-pointer'}`}
        onPointerDown={startDrag}
      >
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-ui-border" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-brand"
          style={{ left: `calc(8px + ${minPct}% - ${minPct * 0.16}px)`, width: `calc(${maxPct - minPct}% - ${(maxPct - minPct) * 0.16}px)` }}
        />
        {/* 두 핸들이 같은 칸에 모이면 원 두 개가 겹쳐 화살표가 뭉개진다. 그때는 바깥으로 벌어지는
            화살표 둘을 담은 알약 하나로 그려서, 모여 있어도 양방향으로 벌릴 수 있는 핸들임이 보이게 한다. */}
        {showTicks && Array.from({ length: sliderSteps + 1 }, (_, index) => {
          const pct = index / sliderSteps * 100
          return <span key={index} aria-hidden="true" className="pointer-events-none absolute top-1/2 h-2 w-px -translate-x-1/2 -translate-y-1/2 bg-ui-muted" style={{ left: `calc(8px + ${pct}% - ${pct * 0.16}px)` }} />
        })}
        {minPct === maxPct ? (
          <div
            aria-label={`${minAriaLabel} / ${maxAriaLabel}`}
            className={`${RANGE_HANDLE_CLASS} z-10 w-7 gap-2`}
            style={{ left: `calc(8px + ${minPct}% - ${minPct * 0.16}px)` }}
          >
            <ChevronGlyph direction="left" />
            <ChevronGlyph direction="right" />
          </div>
        ) : (
          <>
            <div aria-label={minAriaLabel} className={`${RANGE_HANDLE_CLASS} z-10 w-4`} style={{ left: `calc(8px + ${minPct}% - ${minPct * 0.16}px)` }}>
              <ChevronGlyph direction="left" outward />
            </div>
            <div aria-label={maxAriaLabel} className={`${RANGE_HANDLE_CLASS} z-20 w-4`} style={{ left: `calc(8px + ${maxPct}% - ${maxPct * 0.16}px)` }}>
              <ChevronGlyph direction="right" outward />
            </div>
          </>
        )}
        {!disabled && selectableMaxIndex < sliderSteps && (
          <div
            className="absolute inset-y-0 right-0 z-30 cursor-not-allowed"
            style={{ left: `calc(8px + ${blockedStartPct}% - ${blockedStartPct * 0.16}px)` }}
            onPointerEnter={() => setLimitHintVisible(true)}
            onPointerLeave={() => setLimitHintVisible(false)}
            onPointerDown={e => {
              e.stopPropagation()
              setLimitHintVisible(true)
            }}
          />
        )}
      </div>
      <div className={`${labelsAbove ? 'order-first mb-1' : ''} ${disabled ? 'opacity-35' : ''}`}>
        <SliderTickLabels
          labels={labels}
          steps={labelSteps}
          highlightedRange={[minIndex, maxIndex]}
          blockedFromIndex={disabled && disabledReason ? 0 : !disabled && selectableMaxIndex < sliderSteps ? selectableMaxIndex + 1 : undefined}
          onBlockedHintChange={setLimitHintVisible}
        />
      </div>
      {limitHintVisible && hintPos && visibleReason && (disabled || selectableMaxIndex < sliderSteps) && (
        <CursorHintBubble hint={hintPos}>
          {visibleReason}
        </CursorHintBubble>
      )}
    </div>
  )
}

// 라벨 개수(=steps+1)가 슬라이더마다 다르므로, flex justify-between 대신 핸들과 똑같은 방식(각 tick의
// x% 위치에 절대 위치)으로 배치해야 라벨이 항상 그 tick과 x축이 맞는다 — 라벨 폭이 서로 달라도(예:
// "끄기" vs "중분류") 흔들리지 않는다. 양 끝 라벨도 가운데 글자가 핸들 중심 아래에 오도록 가운데 정렬하고,
// 바깥으로 나가는 절반은 설정 창의 좌우 여백(settings-control-inset)이 받아준다.
// inset=false면 양 끝 라벨을 핸들 중심이 아니라 슬라이더 줄(트랙)의 왼쪽·오른쪽 끝에 가운데 맞춘다(상위 업종 강조 개수 슬라이더만 쓴다).
function SliderTickLabels({
  labels,
  steps,
  inset = true,
  alignDecimalPoint = false,
  highlightedIndex,
  highlightedRange,
  blockedFromIndex,
  onBlockedHintChange,
}: {
  labels: string[]
  steps: number
  inset?: boolean
  // 소수점이 있는 라벨은 점의 중심을 눈금에 맞춘다.
  alignDecimalPoint?: boolean
  highlightedIndex?: number
  highlightedRange?: [number, number]
  blockedFromIndex?: number
  onBlockedHintChange?: (visible: boolean, index?: number) => void
}) {
  return (
    <div className={`relative mt-1 h-4 text-[13px]/4 text-ui-muted ${inset ? 'mx-2' : ''}`}>
      {labels.map((label, index) => {
        const decimalIndex = alignDecimalPoint ? label.indexOf('.') : -1
        const blocked = blockedFromIndex !== undefined && index >= blockedFromIndex
        const highlighted = highlightedIndex === index || (
          highlightedRange !== undefined && index >= highlightedRange[0] && index <= highlightedRange[1]
        )
        return (
          <span
            key={index}
            className={`absolute whitespace-nowrap transition-colors duration-300 ${blocked ? 'cursor-not-allowed text-ui-muted' : highlighted ? 'font-medium text-ui-white' : 'text-ui-muted'} ${
              '-translate-x-1/2'
            }`}
            style={{ left: `${(index / steps) * 100}%` }}
            onPointerEnter={blocked ? () => onBlockedHintChange?.(true, index) : undefined}
            onPointerLeave={blocked ? () => onBlockedHintChange?.(false) : undefined}
            onPointerDown={blocked ? () => onBlockedHintChange?.(true, index) : undefined}
          >
            {decimalIndex >= 0 ? (
              <>
                <span className="absolute right-full">{label.slice(0, decimalIndex)}</span>
                .
                <span className="absolute left-full">{label.slice(decimalIndex + 1)}</span>
              </>
            ) : label}
          </span>
        )
      })}
    </div>
  )
}

// 싱글 슬라이더의 실제 레일도 듀얼 슬라이더와 같은 양 끝 핸들 중심(좌우 8px 안쪽)에 맞춘다.
function SingleRangeInput({
  value,
  min,
  max,
  step,
  ariaLabel,
  onChange,
  disabled = false,
  ariaValueText,
  smooth = true,
}: {
  value: number
  min: number
  max: number
  step: number
  ariaLabel: string
  onChange: (value: number) => void
  disabled?: boolean
  ariaValueText?: string
  // false면 손잡이를 미끄러뜨리지 않고 브라우저 기본 손잡이를 그대로 쓴다 — 값이 끊김 없이 이어지는 슬라이더(박스 크기, 텍스트 표시 기준)는 끌 때 손잡이가 늦게 따라오지 않게 이렇게 둔다.
  smooth?: boolean
}) {
  const pct = max === min ? 0 : ((value - min) / (max - min)) * 100
  return (
    <div className={`relative h-4 ${disabled ? 'opacity-35' : ''}`}>
      <span aria-hidden="true" data-slider-track className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-ui-border" />
      <span
        aria-hidden="true"
        className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-brand"
        style={{ width: `calc(8px + ${pct}% - ${pct * 0.16}px)` }}
      />
      {/* 눈에 보이는 손잡이 — 아래 input의 기본 손잡이는 투명하게 두고, 이 손잡이가 값 위치로 바로 옮겨진다(전환 없음). */}
      {smooth && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 box-border h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-0 bg-brand"
          style={{ left: `calc(8px + ${pct}% - ${pct * 0.16}px)` }}
        />
      )}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel}
        aria-valuetext={ariaValueText}
        onChange={e => onChange(Number(e.target.value))}
        disabled={disabled}
        className={`settings-single-slider absolute inset-0 block h-4 w-full disabled:cursor-not-allowed ${smooth ? '' : 'is-native-thumb'}`}
      />
    </div>
  )
}

// 핸들 하나로 딱 하나의 칸만 고르는 슬라이더 — RangeSlider와 달리 범위가 아니라 단일 값(예: 종목
// 박스 표시 내용)을 고를 때 쓴다. 눈금 라벨 배치 방식은 RangeSlider와 동일(라벨 폭과 무관하게 위치 고정).
function SingleValueSlider({
  index,
  labels,
  ariaLabel,
  onChange,
  disabled = false,
  maxSelectableIndex,
  blockedReason,
  labelsAtTrackEnds = false,
  alignDecimalPoint = false,
}: {
  index: number
  labels: string[]
  ariaLabel: string
  onChange: (index: number) => void
  disabled?: boolean
  // true면 양 끝 눈금 글자를 손잡이 중심이 아니라 슬라이더 줄의 양끝에 가운데 맞춘다(상위 업종 강조 개수).
  labelsAtTrackEnds?: boolean
  alignDecimalPoint?: boolean
  // 눈금은 전부 보여주되, 이 인덱스를 넘는 칸은 고를 수 없고 blockedReason을 말풍선으로 알려준다.
  maxSelectableIndex?: number
  blockedReason?: (blockedLabel: string) => ReactNode
}) {
  const steps = Math.max(labels.length - 1, 1)
  const selectableMax = Math.min(maxSelectableIndex ?? steps, steps)
  const isCapped = selectableMax < steps
  const [hintVisible, setHintVisible] = useState(false)
  const [hintPos, setHintPos] = useState<CursorHint | null>(null)
  const [blockedIndex, setBlockedIndex] = useState(steps)
  return (
    <div
      className="relative"
      onPointerEnter={e => setHintPos(cursorHintFrom(e))}
      onPointerMove={e => setHintPos(cursorHintFrom(e))}
      onPointerLeave={() => setHintVisible(false)}
    >
      <SingleRangeInput
        min={0}
        max={steps}
        step={1}
        value={index}
        ariaLabel={ariaLabel}
        onChange={next => {
          if (next > selectableMax) {
            setBlockedIndex(next)
            setHintVisible(true)
            // 이미 고를 수 있는 가장 끝 칸이면 값이 그대로라서 저장하지 않는다 — 저장하면 다른 분류에서 골라 둔 더 깊은 단계가 덮어써진다.
            if (index === selectableMax) return
          }
          onChange(Math.min(next, selectableMax))
        }}
        disabled={disabled}
      />
      <SliderTickLabels
        labels={labels}
        steps={steps}
        inset={!labelsAtTrackEnds}
        alignDecimalPoint={alignDecimalPoint}
        highlightedIndex={index}
        blockedFromIndex={isCapped ? selectableMax + 1 : undefined}
        onBlockedHintChange={isCapped ? (visible, blocked) => {
          setHintVisible(visible)
          if (blocked !== undefined) setBlockedIndex(blocked)
        } : undefined}
      />
      {hintVisible && hintPos && isCapped && blockedReason && (
        <CursorHintBubble hint={hintPos}>{blockedReason(labels[blockedIndex] ?? '')}</CursorHintBubble>
      )}
    </div>
  )
}

// 아래 섹션 컴포넌트들은 전부 페이지가 SettingsPanel의 children으로 직접 골라서 조립한다 — 페이지마다
// 유효한 옵션이 다 다른데(지도는 전부 유효, 섹터는 일부만, 요약/어드민은 전혀 없음), 옵션 하나를 켜고
// 끄는 스위치 하나로는 이 조합을 감당할 수 없기 때문. 새 페이지 전용 옵션이 생기면 그 페이지 파일에
// 새 섹션 컴포넌트를 하나 추가해서 끼워 넣기만 하면 되고, 여기 다른 섹션이나 SettingsPanel 껍데기
// 자체는 안 건드려도 된다.

// 그래프 페이지 "업종 분류 단계" — 막대 하나가 대분류인지 중분류인지 소분류인지 고른다. 맵 설정의 업종 분류 깊이와 같은 계단 모양이지만 켬/끔 스위치가 없고, 고른 단계 하나만 켜진다.
// 분류 자체에 하위 단계가 없으면(거래소 분류 KRX·NXT) 대분류만 고를 수 있다. 저장된 값은 건드리지 않고 화면에서만 막는다.
export function SettingsGraphDepthSection({
  depth,
  onChange,
  selectableDepth,
}: {
  depth: number
  onChange: (depth: number) => void
  selectableDepth: number
}) {
  return (
    <div className="settings-first-depth-level settings-auto-item text-sm">
      <div className="flex max-w-full items-center justify-between">
        <span className="flex items-center text-left text-ui-white">
          <span className="settings-plain-title text-[15px] font-medium leading-[22px]">그룹 분류 단계<SettingChangeDot draftKeys={['groupPage.depth']} /></span>
        </span>
      </div>
      <SettingDescription>그래프 막대가 가리킬 단계 하나 선택</SettingDescription>
      <div className="settings-control-inset">
        <DepthStairSelect
          depth={Math.min(depth, selectableDepth)}
          labels={DEPTH_LABELS}
          label="그룹 분류 단계"
          onChange={index => onChange(index + 1)}
          maxSelectableIndex={selectableDepth - 1}
          single
        />
      </div>
    </div>
  )
}

export function SettingsAverageModeSection({
  avgChangeRateUseSimple,
  onChange,
  enabled,
  onToggle,
  toggleDisabled = false,
  toggleDisabledHint = <>기간 등락률을 보는 동안에는<br />N분 전 대비로 바꿀 수 없습니다.</>,
}: {
  avgChangeRateUseSimple: boolean
  onChange: (useSimple: boolean) => void
  enabled: boolean
  onToggle: () => void
  toggleDisabled?: boolean
  // 토글을 누를 수 없는 이유(기본은 기간 등락률 보기 중). 시장마다 이유가 다르면 그 이유를 준다(종가만 저장하는 시장 등).
  toggleDisabledHint?: ReactNode
}) {
  const options: { value: boolean; label: string; icon: SettingsSectionIconName }[] = [
    { value: false, label: '시총 가중', icon: 'composition' },
    { value: true, label: '동일 가중', icon: 'equal-size' },
  ]
  return (
    <div className="settings-first-depth-level settings-graph-item text-sm">
      <div className="flex max-w-full items-center justify-between text-left text-[15px] font-medium leading-[22px]">
        <span className={`settings-plain-title ${enabled ? 'text-ui-white' : 'text-ui-muted'}`}>등락률 기준<SettingChangeDot draftKeys={['heatmap.avgChangeRateUseSimple']} /></span>
        <span className="relative inline-flex">
          <ToggleSwitch checked={enabled} onChange={onToggle} label="등락률 그래프" hideLabel disabled={toggleDisabled} />
          {toggleDisabled && <BlockedClickHint className="-inset-1">{toggleDisabledHint}</BlockedClickHint>}
        </span>
      </div>
      <div className={`settings-average-control ${enabled ? '' : 'opacity-35'}`}>
        <SettingDescription>그룹 등락률 계산 기준</SettingDescription>
        <div className="settings-control-inset mt-auto mb-auto max-w-full">
          <div role="radiogroup" aria-label="등락률 기준" aria-disabled={!enabled} className="relative grid grid-cols-2 gap-[6px]">
            <SlidingHighlight count={options.length} index={options.findIndex(option => option.value === avgChangeRateUseSimple)} className="rounded-[4px] bg-brand-surface" topInset={62} />
            {options.map(option => {
              const selected = avgChangeRateUseSimple === option.value
              return (
                <button
                  key={option.label}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onChange(option.value)}
                  disabled={!enabled}
                  className="group relative z-10 flex flex-col items-center border-0 bg-transparent p-0 text-ui-white disabled:cursor-not-allowed"
                >
                  <span className="flex h-[54px] w-full items-center justify-center">
                    <SettingsSectionIcon
                      icon={option.icon}
                      className={`mx-auto ${option.value ? 'h-12 w-12' : 'h-[54px] w-[54px]'} ${selected ? 'text-brand' : 'text-ui-muted group-hover:text-ui-white'}`}
                      strokeWidth={option.value ? 0.675 : 0.6}
                    />
                  </span>
                  <span className={`settings-average-option-label mt-2 flex min-h-[25px] w-full items-center justify-center rounded-[4px] px-1 py-1 text-[13px]/4 font-medium whitespace-nowrap ${selected ? '' : 'group-hover:text-ui-white'}`}>
                    {option.label}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

// 그래프 페이지 "N분 전 대비"의 비교 시점 — 15/30/60/120분 중 하나를 슬라이더로 고른다.
const BEFORE_MINUTES_OPTIONS = [15, 30, 60, 120]

export function SettingsBeforeMinutesSection({
  beforeMinutes,
  onChange,
  enabled,
  onToggle,
  disabled = false,
  lockedReason,
}: {
  beforeMinutes: number
  onChange: (minutes: number) => void
  enabled: boolean
  onToggle: () => void
  // 기간 등락률을 보는 동안처럼 잠깐 쓸 수 없을 때(클릭하면 안내가 뜬다).
  disabled?: boolean
  // 이 시장에서는 아예 쓸 수 없을 때 — 등락률 색상의 고정 항목처럼 흐리게 두고 눌러지지 않게 하며, 마우스를 올리면 이유를 보여 준다.
  lockedReason?: ReactNode
}) {
  const locked = lockedReason !== undefined
  // URL 파라미터로 옵션에 없는 값(예: 10)이 들어와도 슬라이더는 가장 가까운 칸을 가리킨다.
  const index = BEFORE_MINUTES_OPTIONS.reduce(
    (best, minutes, i) =>
      Math.abs(minutes - beforeMinutes) < Math.abs(BEFORE_MINUTES_OPTIONS[best] - beforeMinutes) ? i : best,
    0,
  )
  return (
    <div className="settings-second-depth-metric settings-graph-item relative mt-6 text-sm">
      {(disabled || locked) && <BlockedClickHint className="inset-0" showOnHover={locked}>{lockedReason ?? <>기간 등락률을 보는 동안에는<br />N분 전 대비를 사용할 수 없습니다.</>}</BlockedClickHint>}
      <div className="flex max-w-full items-center justify-between text-left text-[15px] font-medium leading-[22px]">
        <span className={`flex items-center gap-1 ${enabled ? 'text-ui-white' : 'text-ui-muted'} ${locked ? 'opacity-35' : ''}`}>
          <span className="settings-plain-title">비교 시점<SettingChangeDot draftKeys={['groupPage.graphMode']} /></span>
          <SettingNotSavedMark />
        </span>
        <ToggleSwitch checked={enabled} onChange={onToggle} label="비교 그래프" hideLabel disabled={disabled || locked} />
      </div>
      <div className={`settings-before-minutes-control ${enabled ? '' : 'opacity-35'}`}>
        <SettingDescription>현재 등락률과 비교할 시점</SettingDescription>
        <div className="settings-slider-control mt-[18px]">
          <SingleValueSlider
            index={index}
            labels={BEFORE_MINUTES_OPTIONS.map(minutes => `${minutes}분`)}
            ariaLabel="비교 시점(분 전)"
            onChange={i => onChange(BEFORE_MINUTES_OPTIONS[i])}
            disabled={disabled || locked || !enabled}
          />
        </div>
      </div>
    </div>
  )
}

function SettingsTaxonomySelector({
  taxonomy,
  onSelectTaxonomy,
  atBottom = false,
  snapshotTime,
  onlyTaxonomy,
  alsoTaxonomies,
  withoutMiddle = false,
  ownDraftKeys,
  actions,
}: {
  taxonomy: TaxonomyKey
  onSelectTaxonomy: (taxonomy: TaxonomyKey) => void
  atBottom?: boolean
  // Mode 제목 줄 오른쪽에 둘 저장·되돌리기 아이콘(하단 배치일 때만 넘긴다).
  actions?: ReactNode
  snapshotTime?: string | null
  // 이 분류만 고를 수 있는 화면 — 나머지 칸은 보이되 눌리지 않고, 한국 설정의 저장 안 한 변경 표시를 쓰지 않으며, 업데이트 시각 줄은 자리만 잡고 숨긴다.
  onlyTaxonomy?: TaxonomyKey
  // onlyTaxonomy 화면에서 추가로 고를 수 있는 분류(일본·미국 종목·섹터의 내 기준처럼 관리자에게만 여는 모드).
  alsoTaxonomies?: readonly TaxonomyKey[]
  // 가운데(거래소) 칸이 없는 화면에서 켠다(2026-12-11부터 일본·미국도 가운데 칸이 있다).
  withoutMiddle?: boolean
  // 이 분류만 고르는 화면(일본 지도 등)이 자기 설정의 저장 안 한 변경을 분류 칸에 표시할 때 쓰는 저장 이름.
  ownDraftKeys?: readonly string[]
}) {
  const exchangeName = exchangeNameOf(useLocation().pathname)
  const ownDirty = useHasDraftForKeys(ownDraftKeys ?? [])
  const marketryDirty = useHasDrafts('marketry')
  const exchangeDirty = useHasDrafts('exchange')
  const mineDirty = useHasDrafts('mine')
  // KRX와 NXT는 "거래소" 한 칸으로 합쳤고, 지금 어느 쪽 종목을 보여줄지는 시간대가 정한다. 내 기준은 로그인이 필요하다(고르면 로그인 창이 뜬다).
  // 가운데 칸이 없는 화면도 세 칸 자리와 폭은 한국과 같게 두고 가운데 자리만 비운다.
  const options: { key: TaxonomyKey; label: string; empty?: boolean }[] = [
    { key: 'MARKETRY', label: TAXONOMY_NAMES.MARKETRY.tab },
    { key: 'KRX', label: exchangeName, empty: withoutMiddle },
    { key: 'MINE', label: TAXONOMY_NAMES.MINE.tab },
  ]
  const isExchange = taxonomy === 'KRX' || taxonomy === 'NXT'
  const isSelected = (key: TaxonomyKey) => (key === 'KRX' ? isExchange : taxonomy === key)
  // 한 가지 분류만 쓰는 화면은 지금 고른 분류에 자기 설정의 저장 안 한 변경 표시를 단다(관리자가 내 기준을 고른 일본·미국 화면 포함).
  const hasDraft = (key: TaxonomyKey) => onlyTaxonomy
    ? key === taxonomy && ownDirty
    : key === 'MARKETRY' ? marketryDirty : key === 'MINE' ? mineDirty : exchangeDirty
  const isLocked = (key: TaxonomyKey) => onlyTaxonomy !== undefined && key !== onlyTaxonomy && alsoTaxonomies?.includes(key) !== true

  return (
    <div style={atBottom ? { backgroundColor: TAXONOMY_BACKGROUND_COLOR } : undefined} className={`${atBottom ? 'settings-long-line-t shrink-0 border-t border-ui-border px-[22px] pt-3 pb-3' : 'mb-6 pt-3 pb-6'} text-ui-white`}>
      <div className="grid h-6 grid-cols-3 items-center gap-[6px]">
        <p data-map-select-title className="col-span-2 font-roboto-latin flex h-6 items-center whitespace-nowrap uppercase text-lg font-bold leading-none text-ui-white">
        {/* 발표 자료의 제목 강조처럼 앞에 세로 막대를 하나 둔다. 색은 홈페이지 메인색(청록)이다. */}
        <span aria-hidden="true" className="mr-[6px] inline-block h-5 w-1 shrink-0 rounded-sm bg-brand" />
        {TAXONOMY_SELECT_TITLE}
        </p>
        <div className="col-span-1 flex justify-center"><div className="mr-[7px]">{actions}</div></div>
      </div>
      <div role="radiogroup" aria-label={TAXONOMY_SELECT_TITLE} className="relative mt-2 grid grid-cols-3 gap-[6px]">
        <SlidingHighlight count={options.length} index={options.findIndex(option => isSelected(option.key))} className="rounded-[4px] bg-brand-surface" />
        {options.map(option => option.empty ? <div key={option.label} aria-hidden="true" /> : (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={isSelected(option.key)}
            aria-disabled={isLocked(option.key) || undefined}
            aria-label={hasDraft(option.key) ? `${option.label}, 저장하지 않은 변경 있음` : option.label}
            onClick={() => !isSelected(option.key) && !isLocked(option.key) && onSelectTaxonomy(option.key)}
            className="settings-choice-hover aria-disabled:cursor-not-allowed aria-disabled:opacity-40 relative z-10 flex min-h-[34px] items-center justify-center rounded-[4px] border-0 bg-transparent px-0.5 py-1 text-center text-sm leading-none font-medium whitespace-nowrap text-ui-white transition-colors duration-[500ms]"
          >
            {option.label}
            {hasDraft(option.key) && <span aria-hidden="true" className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-brand" />}
            {isLocked(option.key) && <BlockedClickHint className="inset-0" showOnHover>{[onlyTaxonomy ?? 'MARKETRY', ...(alsoTaxonomies ?? [])].map(item => `[${item === 'KRX' ? exchangeName : TAXONOMY_NAMES[item].title}]`).join('·')} 모드만 제공합니다.</BlockedClickHint>}
          </button>
        ))}
      </div>
      {/* 업데이트 시각이 없어도(올린 MARKETRY가 아직 없을 때 등) 줄은 그대로 둬서 다른 분류와 모양이 달라지지 않게 한다. 시각 글자만 같은 폭으로 자리를 잡고 숨긴다. */}
      {atBottom && (
        <p aria-hidden={onlyTaxonomy && !snapshotTime ? true : undefined} className={`${onlyTaxonomy && !snapshotTime ? 'invisible ' : ''}${FONT_BAR_TIME_SHAPE} mt-2 flex items-center justify-center gap-1.5 whitespace-nowrap text-xs font-medium text-ui-text`}>
          <span className="flex items-center">
            업데이트
            <SettingHelpBubble
              label="업데이트"
              // 말풍선마다 주어를 빨간 굵은 글씨로 강조한다(합산/별도 말풍선의 전일·당일과 같은 모양). 조사(가)는 강조하지 않는다.
              description={
                isExchange && exchangeName !== '한국거래소' ? (
                  <>
                    <b className="text-status-error-ink">{exchangeName}</b>에서 받은{'\n'}종목·업종 정보를{'\n'}마지막으로 갱신한 시각입니다.
                  </>
                ) : isExchange ? (
                  <>
                    <b className="text-status-error-ink">키움증권</b>에서 받은{'\n'}종목·업종 정보를 서버에{'\n'}마지막으로 동기화한 시각입니다.{'\n\n'}시세 갱신 시각이나 거래소의{'\n'}공식 분류 변경 시각과는 다릅니다.
                  </>
                ) : taxonomy === 'MINE' ? (
                  <>
                    <b className="text-status-error-ink">내가</b> 종목·그룹 정보를{'\n'}마지막으로 수정한 시각입니다.
                  </>
                ) : (
                  <>
                    <b className="text-status-error-ink">MARKETRY</b>가 종목·그룹 정보를{'\n'}마지막으로 수정한 시각입니다.
                  </>
                )
              }
            />
          </span>
          <span className={snapshotTime ? undefined : 'invisible'}>{toSnapshotDateLabel(snapshotTime ?? MARKET_MAP_SNAPSHOT_PLACEHOLDER_ISO)}</span>
          <span className={snapshotTime ? undefined : 'invisible'}>{toSnapshotTimeOnlyLabel(snapshotTime ?? MARKET_MAP_SNAPSHOT_PLACEHOLDER_ISO)}</span>
        </p>
      )}
    </div>
  )
}

export function SettingsStockSizeSelector({
  marketCapRatio,
  onChangeMarketCapRatio,
}: {
  marketCapRatio: number
  onChangeMarketCapRatio: (value: number) => void
}) {
  return (
    <div className="settings-first-stock-size settings-auto-item text-ui-white mb-6 pt-3 pb-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <SettingTitle help className="text-[15px]" draftKeys={['heatmap.boxSizeMarketCapRatio']}>박스 크기</SettingTitle>
          <SettingHelpBubble label="박스 크기" description={"박스 면적은 시가총액^(비율÷100)으로 계산합니다.\n시가총액은 전일 종가 기준입니다.\n0%는 모든 종목을 같은 크기로 표시합니다.\n50%는 시가총액의 제곱근 비율로 표시합니다.\n100%는 시가총액에 비례해 표시합니다."} />
        </div>
      </div>
      <SettingDescription>시가총액이 박스 크기에 반영되는 정도</SettingDescription>
      <div className="settings-slider-control">
        <div className="mb-2 flex h-[22px] items-center justify-between text-ui-muted">
          <SettingsSectionIcon icon="equal-size" className="h-7 w-7 shrink-0" strokeWidth={1.15} />
          <span aria-live="polite" aria-atomic="true" className="rounded-[4px] border border-ui-border bg-ui-control px-1.5 py-0.5 text-[13px]/4 text-ui-white">
            {marketCapRatio}%
          </span>
          <SettingsSectionIcon icon="composition" className="h-7 w-7 shrink-0" strokeWidth={1.15} />
        </div>
        <SingleRangeInput
          min={0}
          max={100}
          step={1}
          value={marketCapRatio}
          smooth={false}
          ariaLabel="박스 크기 시가총액 비율"
          ariaValueText={`${marketCapRatio}%`}
          onChange={onChangeMarketCapRatio}
        />
        <div className="relative mt-1 h-4 text-[13px]/4 text-ui-muted">
          <span className="absolute left-2 -translate-x-1/2 whitespace-nowrap">동일</span>
          <span className="absolute right-2 translate-x-1/2 whitespace-nowrap">비례</span>
        </div>
      </div>
    </div>
  )
}

export function SettingsSectorLevelSection({
  maxDepth,
  sectorLevelEnabled,
  onToggleSectorLevel,
  availableMaxDepth,
  taxonomy,
  onChangeMaxDepth,
  activeDepthMetric,
  onChangeActiveDepthMetric,
  depthMetricEnabled,
  onToggleDepthMetric,
  depthMetricMinIndex,
  depthMetricMaxIndex,
  onChangeDepthMetricRange,
  stockLabelModeIndex,
  stockLabelEnabled,
  onToggleStockLabel,
  onChangeStockLabelModeIndex,
  decimalPlacesIndex,
  onChangeDecimalPlacesIndex,
  showDecimalPlaces = false,
  showDivider = false,
  showTaxonomy = true,
  showStockDisplay = true,
}: {
  // "업종 분류 탭" 위에 구분선(border-t)을 그릴지 — 고정된 Mode 칸(또는 동일 가중) 바로 다음에
  // 올 때는 그 자체로 이미 구분되므로 false로 끈다. "종목 박스"는 "업종 분류 탭" 바로 다음이라 항상 그린다.
  showDivider?: boolean
  // null이면 제한 없음(=availableMaxDepth 전체 다 보여줌). 슬라이더가 다룰 수 있는 실제 상한은
  // 지금 트리(exclude/tier 필터링까지 반영된)의 최대 뎁스라 따로 내려받는다.
  maxDepth: number | null
  sectorLevelEnabled: boolean
  onToggleSectorLevel: () => void
  availableMaxDepth: number
  // 거래소(KRX·NXT) 분류는 대분류만 있어서 중·소분류는 고를 수 없다. MARKETRY만 하위 분류를 가진다.
  taxonomy?: TaxonomyKey
  onChangeMaxDepth: (value: number) => void
  // 그룹 탭에 표시할 네 항목 중 하나만 고른다.
  activeDepthMetric: DepthMetric
  onChangeActiveDepthMetric: (metric: DepthMetric) => void
  // 그룹 탭 표시 항목 전체의 표시 여부.
  depthMetricEnabled: boolean
  onToggleDepthMetric: () => void
  // 인덱스는 뎁스에 직접 대응(0=대분류, 1=중분류, ...) — 선택한 모든 항목에 공통으로 적용된다.
  depthMetricMinIndex: number
  depthMetricMaxIndex: number
  onChangeDepthMetricRange: (minIndex: number, maxIndex: number) => void
  // 종목 박스에 이름만(1)/등락률만(2)/둘 다(3) 보여줄지. 표시 여부는 별도 토글로 제어한다.
  stockLabelModeIndex: number
  stockLabelEnabled: boolean
  onToggleStockLabel: () => void
  onChangeStockLabelModeIndex: (index: number) => void
  // 종목 박스가 전체 히트맵 넓이에서 이 비중(%) 미만이면 종목명/등락률을 표시하지 않는다.
  // 등락률(%) 표시 소수점 자릿수(0=정수, 1=소수 1자리, 2=소수 2자리).
  decimalPlacesIndex: number
  onChangeDecimalPlacesIndex: (index: number) => void
  // true면 "종목 박스" 그룹에 "등락률 소수점" 슬라이더를 같이 그린다 — 지도 페이지에서 실제로 히트맵
  // 등락률(%) 표시에 쓰이는 설정이라 지도 페이지에서만 켠다(GRAPH는 그래프 자체 소수점 포맷을 따로
  // 쓰므로 기본 false로 숨긴다).
  showDecimalPlaces?: boolean
  // 업종 설정과 종목 박스 표기를 서로 다른 사이드바 탭에서 보여줄 수 있다.
  showTaxonomy?: boolean
  showStockDisplay?: boolean
}) {
  // 설정에서 선택할 수 있는 최소 단계는 대/중/소분류까지 보장한다. 실제 데이터가 얕으면 해당 단계의
  // 화면 결과만 비어 있을 뿐, 사용자가 미리 설정해 둔 값을 UI가 임의로 막거나 지우지는 않는다.
  const depthLabelCount = Math.max(availableMaxDepth, DEPTH_LABELS.length)
  // 분류 자체에 하위 단계가 없으면(거래소 분류 KRX·NXT) 그 단계는 고를 수 없다. MARKETRY와 내 기준(MINE)는 대·중·소분류 트리라 고를 수 있다.
  // 저장된 값은 건드리지 않고 화면에서만 막는다.
  const selectableDepth = taxonomy === 'KRX' || taxonomy === 'NXT' ? 1 : depthLabelCount
  const depthValue = Math.min(maxDepth ?? depthLabelCount, selectableDepth)
  const depthMetricMaxSelectableIndex = Math.max(0, Math.min(selectableDepth, maxDepth ?? selectableDepth) - 1)
  const isDepthMetricDisabled = !sectorLevelEnabled
  const depthMetricLabels = Array.from({ length: depthLabelCount }, (_, index) => DEPTH_LABELS[index] ?? `${index + 1}차 분류`)
  // 레벨 값은 1=대분류, 2=중분류, 3=소분류. 슬라이더 인덱스와 1만큼 차이 난다.
  // 선택값은 저장한 범위를 그대로 유지하되, 현재 업종 단계를 넘는 부분만 화면에서 잘라 보여준다.
  const depthMetricSliderMinIndex = Math.min(depthMetricMinIndex, depthMetricMaxSelectableIndex)
  const depthMetricSliderMaxIndex = Math.min(depthMetricMaxIndex, depthMetricMaxSelectableIndex)
  const isDepthMetricRangeDisabled = isDepthMetricDisabled || !depthMetricEnabled
  const isDecimalPlacesDisabled = !stockLabelEnabled || stockLabelModeIndex === 1
  const exchangeName = exchangeNameOf(useLocation().pathname)
  const [depthMetricSectionHint, setDepthMetricSectionHint] = useState<CursorHint | null>(null)
  const [depthRangeSectionHint, setDepthRangeSectionHint] = useState<CursorHint | null>(null)
  const [decimalPlacesHint, setDecimalPlacesHint] = useState<CursorHint | null>(null)

  return (
    <div className="text-ui-white">
      {showTaxonomy && <div className={showDivider ? 'mt-6 pt-8' : ''}>
        <div>
          <div className="settings-first-depth-level settings-auto-item text-sm">
            <div className="flex max-w-full items-center justify-between">
              <span className="flex items-center text-left text-ui-white">
                <SettingTitle className="text-[15px]" help draftKeys={['heatmap.selectedMaxDepth', 'heatmap.sectorLevelEnabled']}>그룹 분류 깊이</SettingTitle>
                <SettingHelpBubble
                  label="그룹 분류 깊이"
                  description={<>선택한 단계까지 그룹을 세분화합니다.<br />끄면 그룹 구분 없이 종목만 표시하고,<br /><span className="inline-block whitespace-nowrap font-bold">{settingNumber('depthMetric')}) 그룹 지표</span>와<br /><span className="inline-block whitespace-nowrap font-bold">{settingNumber('topPick')}) 상위 그룹 강조</span>도<br />함께 비활성화됩니다.</>}
                />
              </span>
              <ToggleSwitch
                checked={sectorLevelEnabled}
                onChange={onToggleSectorLevel}
                label="그룹 분류 깊이 사용"
                hideLabel
                compact
              />
            </div>
            <SettingDescription dimmed={!sectorLevelEnabled}>선택한 단계까지 모두 표시</SettingDescription>
            <div className={`settings-control-inset ${sectorLevelEnabled ? '' : 'opacity-35'}`}>
              <DepthStairSelect
                depth={depthValue}
                labels={depthMetricLabels}
                label="그룹 분류 깊이"
                onChange={index => onChangeMaxDepth(index + 1)}
                disabled={!sectorLevelEnabled}
                maxSelectableIndex={selectableDepth - 1}
              />
            </div>
          </div>
          <div className="settings-second-depth-metric settings-auto-item relative text-sm mt-6">
            <div className={`settings-auto-content ${isDepthMetricDisabled ? 'opacity-35' : ''}`}>
              <div className="flex max-w-full items-center justify-between">
                <span className="flex items-center text-left text-ui-white">
                  <SettingTitle className="text-[15px]" draftKeys={['heatmap.activeDepthMetric', 'heatmap.depthMetricEnabled']}>그룹 지표</SettingTitle>
                </span>
                <ToggleSwitch
                  checked={depthMetricEnabled}
                  onChange={onToggleDepthMetric}
                  label="그룹 지표 사용"
                  hideLabel
                  compact
                  disabled={isDepthMetricDisabled}
                />
              </div>
              <SettingDescription dimmed={!depthMetricEnabled}>그룹명 옆에 표시할 값</SettingDescription>
              <SettingsDropdown
                options={GRAPH_TAB_METRIC_OPTIONS}
                value={activeDepthMetric}
                onChange={onChangeActiveDepthMetric}
                ariaLabel="그룹 지표"
                badge="그룹명"
                brandChevron
                disabled={isDepthMetricDisabled || !depthMetricEnabled}
                className={`max-w-full settings-control-inset ${depthMetricEnabled ? '' : 'opacity-35'}`}
              />
              {/* 업종 지표 버튼이 지도에서 종목 상자 위(업종 머리글)에 놓인다는 것을 보여 주는 가짜 상자 — 누를 수 없는 그림이라 회색 선으로만 그린다. */}
              <div aria-hidden="true" className={`settings-control-inset pointer-events-none max-w-full ${depthMetricEnabled ? '' : 'opacity-35'}`}>
                <div className="relative h-[63px] rounded-b-[4px] border-x-2 border-b-2 border-ui-control pb-px">
                  <span className="absolute inset-y-0 left-[42%] border-l-2 border-ui-control" />
                  <span className="absolute left-[42%] right-0 top-1/2 border-t-2 border-ui-control" />
                  <span className="absolute left-0 top-[58%] w-[42%] border-t-2 border-ui-control" />
                  <span className="absolute bottom-0 left-[20%] top-[58%] border-l-2 border-ui-control" />
                  <span className="absolute left-[70%] top-0 h-1/2 border-l-2 border-ui-control" />
                  <span className="absolute left-[70%] right-0 top-1/4 border-t-2 border-ui-control" />
                  <span className="absolute left-[85%] top-0 h-1/4 border-l-2 border-ui-control" />
                  <span className="absolute left-[85%] top-1/4 h-1/4 border-l-2 border-ui-control" />
                  <span className="absolute bottom-0 left-[64%] top-1/2 border-l-2 border-ui-control" />
                  <span className="absolute bottom-0 left-[79%] top-1/2 border-l-2 border-ui-control" />
                  <span className="absolute left-[64%] right-0 top-[75%] border-t-2 border-ui-control" />
                </div>
              </div>
            </div>
            {isDepthMetricDisabled && (
              <div
                className="absolute inset-0 z-10 cursor-not-allowed"
                onPointerEnter={e => setDepthMetricSectionHint(cursorHintFrom(e))}
                onPointerMove={e => setDepthMetricSectionHint(cursorHintFrom(e))}
                onPointerLeave={() => setDepthMetricSectionHint(null)}
                onPointerDown={e => {
                  e.preventDefault()
                  setDepthMetricSectionHint(cursorHintFrom(e))
                }}
              />
            )}
            {isDepthMetricDisabled && depthMetricSectionHint && (
              <CursorHintBubble hint={depthMetricSectionHint}>
                <span className="inline-block whitespace-nowrap font-bold">{settingNumber('depthLevel')}) 그룹 분류 깊이</span> 토글을 켜면<br />활성화됩니다.
              </CursorHintBubble>
            )}
          </div>
          <div
            aria-disabled={isDepthMetricRangeDisabled}
            className={`settings-third-depth-range settings-auto-item relative text-sm mt-6 ${isDepthMetricRangeDisabled ? 'cursor-not-allowed' : ''}`}
          >
            <span className={`flex items-center text-left text-[15px] text-ui-white ${isDepthMetricRangeDisabled ? 'opacity-35' : ''}`}>
              <SettingTitle draftKeys={['heatmap.depthMetricMinIndex', 'heatmap.depthMetricMaxIndex']}>지표 표시 단계</SettingTitle>
            </span>
            <div className={isDepthMetricRangeDisabled ? 'opacity-35' : ''}>
              <SettingDescription>지표를 표시할 그룹 단계 범위</SettingDescription>
            </div>
            <div className={`settings-control-inset ${isDepthMetricRangeDisabled ? 'opacity-35' : ''}`}>
              <DepthStairRange
                minIndex={depthMetricSliderMinIndex}
                maxIndex={depthMetricSliderMaxIndex}
                labels={depthMetricLabels}
                maxSelectableIndex={depthMetricMaxSelectableIndex}
                valueLabel={GRAPH_TAB_METRIC_OPTIONS.find(option => option.key === activeDepthMetric)?.label}
                blockedHint={selectableDepth < depthLabelCount
                  ? `[${exchangeName}] 모드는\n대분류만 제공합니다.`
                  : `**${settingNumber('depthLevel')}) 그룹 분류 깊이**에서\n더 깊은 그룹 단계를 선택하면\n활성화됩니다.`}
                onChange={onChangeDepthMetricRange}
                disabled={isDepthMetricRangeDisabled}
              />
            </div>
            {isDepthMetricRangeDisabled && (
              <div
                className="absolute inset-0 z-10 cursor-not-allowed"
                onPointerEnter={e => setDepthRangeSectionHint(cursorHintFrom(e))}
                onPointerMove={e => setDepthRangeSectionHint(cursorHintFrom(e))}
                onPointerLeave={() => setDepthRangeSectionHint(null)}
                onPointerDown={e => {
                  e.preventDefault()
                  setDepthRangeSectionHint(cursorHintFrom(e))
                }}
              />
            )}
            {isDepthMetricRangeDisabled && depthRangeSectionHint && (
              <CursorHintBubble hint={depthRangeSectionHint}>
                {!sectorLevelEnabled
                  ? <><span className="inline-block whitespace-nowrap font-bold">{settingNumber('depthLevel')}) 그룹 분류 깊이</span> 토글을 켜면<br />활성화됩니다.</>
                  : <><span className="inline-block whitespace-nowrap font-bold">{settingNumber('depthMetric')}) 그룹 지표</span> 토글을 켜면<br />활성화됩니다.</>}
              </CursorHintBubble>
            )}
          </div>
        </div>
      </div>}
      {/* 종목 박스 탭의 박스 크기 다음에 종목 표기, 등락률 소수점을
          같은 번호 위계로 이어서 표시한다. */}
      {showStockDisplay && <div className={showTaxonomy ? 'mt-6 pt-8' : 'pt-0'}>
        <div>
          <div className="settings-second-stock-label settings-auto-item text-sm mt-2">
            <div className="flex max-w-full items-center justify-between">
              <span className="flex items-center text-left text-ui-white">
                <SettingTitle className="text-[15px]" draftKeys={['heatmap.stockLabelEnabled', 'heatmap.stockLabelModeIndex']}>박스 내 표기</SettingTitle>
              </span>
              <ToggleSwitch
                checked={stockLabelEnabled}
                onChange={onToggleStockLabel}
                label="박스 내 표기 사용"
                hideLabel
                compact
              />
            </div>
            <div className={stockLabelEnabled ? '' : 'opacity-35'}>
              <SettingDescription>박스 안에 표시할 내용</SettingDescription>
            </div>
            <div className={`settings-control-inset max-w-full ${stockLabelEnabled ? '' : 'opacity-35'}`}>
              {/* 3-2) 업종 지표처럼 업종 머리글(가짜 줄) 아래 종목 상자 안에 버튼이 놓인 모양 — 누를 수 없는 그림이다. */}
              <div aria-hidden="true" className="pointer-events-none flex h-[25px] items-center rounded-t-[4px] bg-ui-control pl-[2.5px]">
                <span className="whitespace-nowrap rounded-[4px] bg-ui-panel px-1.5 text-[12px] font-bold leading-[20px] text-ui-white">그룹명</span>
              </div>
              <div className="px-px pb-px pt-[2px]">
            <div role="radiogroup" aria-label="박스 내 표기" className="relative grid h-[60px] w-full grid-cols-3 gap-[2px]">
              <SlidingHighlight square bottomRadius={4} gap={2} count={STOCK_LABEL_MODE_LABELS.length} index={stockLabelModeIndex - 1} className="bg-brand-surface" />
              {STOCK_LABEL_MODE_LABELS.map((label, index) => {
                const value = index + 1
                const selected = stockLabelModeIndex === value
                return (
                  <button
                    key={label}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={!stockLabelEnabled}
                    onClick={() => onChangeStockLabelModeIndex(value)}
                    className={`settings-choice-hover relative z-10 h-full rounded-none ${index === 0 ? 'rounded-bl-[4px]' : index === STOCK_LABEL_MODE_LABELS.length - 1 ? 'rounded-br-[4px]' : ''} border-0 bg-transparent px-1 py-1 text-[13px]/4 font-medium text-ui-white transition-colors duration-[500ms] disabled:cursor-not-allowed`}
                  >
                    {label === '모두' ? (
                      <span className="flex flex-col items-center gap-0.5">
                        <span>종목명</span>
                        <span>등락률</span>
                      </span>
                    ) : label}
                  </button>
                )
              })}
            </div>
              </div>
            </div>
          </div>
          {showDecimalPlaces && (
            <div
              aria-disabled={isDecimalPlacesDisabled || undefined}
              className={`settings-fourth-decimal-places settings-auto-item relative text-sm mt-6 ${isDecimalPlacesDisabled ? 'cursor-not-allowed' : ''}`}
              onPointerEnter={isDecimalPlacesDisabled ? e => setDecimalPlacesHint(cursorHintFrom(e)) : undefined}
              onPointerMove={isDecimalPlacesDisabled ? e => setDecimalPlacesHint(cursorHintFrom(e)) : undefined}
              onPointerLeave={() => setDecimalPlacesHint(null)}
              onPointerDown={isDecimalPlacesDisabled ? e => {
                e.preventDefault()
                setDecimalPlacesHint(cursorHintFrom(e))
              } : undefined}
            >
              <div className={`settings-auto-content ${isDecimalPlacesDisabled ? 'opacity-35' : ''}`}>
              <span className="flex max-w-full items-center text-left text-[15px] text-ui-white">
                <SettingTitle draftKeys={['heatmap.decimalPlacesIndex']}>등락률 소수점</SettingTitle>
              </span>
              <SettingDescription>종목 등락률의 소수점 자릿수</SettingDescription>
              {/* 1-2)와 같은 가짜 종목 상자 — 세 칸이 0·1·2자리 눈금이고, 슬라이더 손잡이가 각 칸 가운데에 멈춘다. */}
              <div className="settings-control-inset max-w-full">
                <div aria-hidden="true" className="pointer-events-none flex h-[25px] items-center rounded-t-[4px] bg-ui-control pl-[2.5px]">
                  <span className="whitespace-nowrap rounded-[4px] bg-ui-panel px-1.5 text-[12px] font-bold leading-[20px] text-ui-white">그룹명</span>
                </div>
                <div className="relative h-[62px]">
                  <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 top-[2px] grid grid-cols-3 gap-[2px]">
                    <span className="rounded-bl-[4px] bg-ui-control" />
                    <span className="bg-ui-control" />
                    <span className="rounded-br-[4px] bg-ui-control" />
                  </div>
                  <div
                    className="absolute top-[13px] [&_[data-slider-track]]:bg-ui-background"
                    style={{ left: 'calc((100% - 4px) / 6 - 8px)', width: 'calc((100% - 4px) * 2 / 3 + 4px + 16px)' }}
                  >
                    <SingleValueSlider
                      index={decimalPlacesIndex}
                      labels={DECIMAL_PLACES_LABELS}
                      ariaLabel="등락률 소수점 자릿수"
                      onChange={onChangeDecimalPlacesIndex}
                      disabled={isDecimalPlacesDisabled}
                    />
                  </div>
                </div>
              </div>
              </div>
              {isDecimalPlacesDisabled && decimalPlacesHint && (
                <CursorHintBubble hint={decimalPlacesHint}>
                  {!stockLabelEnabled ? (
                    <><span className="inline-block whitespace-nowrap font-bold">{settingNumber('boxLabel')}) 박스 내 표기</span> 토글을 켜면<br />활성화됩니다.</>
                  ) : (
                    <><span className="inline-block whitespace-nowrap font-bold">{settingNumber('boxLabel')}) 박스 내 표기</span>에서<br />등락률이 포함된 칸을 선택하면<br />활성화됩니다.</>
                  )}
                </CursorHintBubble>
              )}
            </div>
          )}
        </div>
      </div>}
    </div>
  )
}

// 지도 페이지 관리자 전용 미사용 탭의 종목 정보 설정. 기존 설정 키와 지도 동작은 유지한다.
// 공통 설정 탭의 "종목 이동" — 지도에서 종목 박스를 끌어 다른 업종에 놓으면 화면에서만 옮겨 그린다(서버·브라우저에 저장하지 않고, 다른 페이지로 가거나 새로고침하면 원래대로).
export function SettingsStockMoveSection({
  enabled,
  onChange,
}: {
  enabled: boolean
  onChange: (enabled: boolean) => void
}) {
  return (
    <div className="settings-plain-button-item h-[180px] text-sm text-ui-white">
      <span className="flex max-w-full items-center text-left text-[15px] text-ui-white">
        <span className="settings-plain-title">종목 이동</span>
        <SettingNotSavedMark />
        <SettingHelpBubble label="종목 이동" description={"종목을 끌어 다른 그룹에 놓으면\n화면에서만 옮겨 보입니다.\n저장되지 않으며 다른 페이지로\n가면 원래대로 돌아갑니다."} />
      </span>
      <SettingDescription>종목을 끌어 다른 그룹으로 이동</SettingDescription>
      <div
        role="radiogroup"
        aria-label="종목 이동"
        className="relative mt-[18px] grid max-w-full settings-control-inset grid-cols-2 gap-[6px]"
      >
        <SlidingHighlight count={2} index={enabled ? 1 : 0} className="rounded-[4px] bg-brand-surface" />
        {[
          { label: '끄기', value: false },
          { label: '켜기', value: true },
        ].map(option => (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={enabled === option.value}
            onClick={() => onChange(option.value)}
            className="settings-choice-hover relative z-10 min-h-[25px] rounded-[4px] border-0 bg-transparent px-1 py-1 text-[13px]/4 font-medium text-ui-white transition-colors duration-[500ms]"
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}

// 공통 설정 탭의 마지막 항목 — 지금 Mode의 설정을 기본값으로 초기화한다(로그인한 회원).
function SettingsResetSection({ disabled, onReset }: { disabled: boolean; onReset: () => void }) {
  return (
    <div className="settings-plain-button-item h-[180px] text-sm text-ui-white">
      <span className="flex max-w-full items-center text-left text-[15px] text-ui-white">
        <span className="settings-plain-title">초기화</span>
      </span>
      <SettingDescription>현재 Mode의 설정을 기본값으로 변경</SettingDescription>
      <div className="settings-button-area max-w-full settings-control-inset">
        <button type="button" disabled={disabled} onClick={onReset} className="min-h-[25px] w-full rounded-[4px] border-0 bg-ui-control px-1 py-1 text-[13px]/4 font-medium text-ui-white transition-colors hover:bg-ui-control-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-35">초기화</button>
      </div>
    </div>
  )
}

export function SettingsStockPopupSection({
  stockPopupOnHover,
  onChangeStockPopupOnHover,
}: {
  stockPopupOnHover: boolean
  onChangeStockPopupOnHover: (onHover: boolean) => void
}) {
  return (
    <div className="settings-plain-button-item h-[180px] text-sm text-ui-white">
      <span className="flex max-w-full items-center text-left text-[15px] text-ui-white">
        <span className="settings-plain-title">종목 정보</span>
        <SettingHelpBubble label="종목 정보" description={"그룹 정보는 우클릭으로만\n열 수 있습니다."} />
      </span>
      <SettingDescription>종목 정보를 여는 방식</SettingDescription>
      <div
        role="radiogroup"
        aria-label="종목 정보 여는 방식"
        className="relative mt-[18px] grid max-w-full settings-control-inset grid-cols-2 gap-[6px]"
      >
        <SlidingHighlight count={2} index={stockPopupOnHover ? 1 : 0} className="rounded-[4px] bg-brand-surface" />
        {[
          { label: '우클릭', onHover: false },
          { label: '마우스 올리기', onHover: true },
        ].map(option => {
          const selected = stockPopupOnHover === option.onHover
          return (
            <button
              key={option.label}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChangeStockPopupOnHover(option.onHover)}
              className="settings-choice-hover relative z-10 min-h-[25px] rounded-[4px] border-0 bg-transparent px-1 py-1 text-[13px]/4 font-medium text-ui-white transition-colors duration-[500ms]"
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const STOCK_CHART_TRIGGER_OPTIONS: { label: string; value: StockChartTrigger }[] = [
  { label: '우클릭', value: 'rightClick' },
  { label: '원 클릭', value: 'click' },
  { label: '더블 클릭', value: 'doubleClick' },
]

export function SettingsStockChartSection({
  trigger,
  onChangeTrigger,
  rightClickDisabled,
}: {
  trigger: StockChartTrigger
  onChangeTrigger: (trigger: StockChartTrigger) => void
  // 종목 정보가 마우스 올리기이면 우클릭 팝업이 없어서 우클릭으로는 차트를 열 수 없다.
  rightClickDisabled: boolean
}) {
  return (
    <div className="settings-plain-button-item h-[180px] text-sm text-ui-white">
      <span className="flex max-w-full items-center text-left text-[15px] text-ui-white">
        <span className="settings-plain-title">종목 차트</span>
        <SettingHelpBubble label="종목 차트" description={"우클릭은 팝업의 차트 아이콘을 눌러 엽니다.\n원 클릭·더블 클릭은 종목 박스에서\n바로 엽니다. 종목 이동이 켜져 있으면\n원 클릭·더블 클릭으로 열리지 않습니다.\n종목 정보가 마우스 올리기이면\n우클릭은 고를 수 없습니다."} />
      </span>
      <SettingDescription>종목 차트를 여는 방식</SettingDescription>
      <div
        role="radiogroup"
        aria-label="종목 차트 여는 방식"
        className="relative mt-[18px] grid max-w-full settings-control-inset grid-cols-3 gap-[6px]"
      >
        <SlidingHighlight count={3} index={STOCK_CHART_TRIGGER_OPTIONS.findIndex(option => option.value === trigger)} className="rounded-[4px] bg-brand-surface" />
        {STOCK_CHART_TRIGGER_OPTIONS.map(option => {
          const selected = trigger === option.value
          const disabled = rightClickDisabled && option.value === 'rightClick'
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              data-hint={disabled ? '종목 정보가 마우스 올리기일 때는 고를 수 없습니다' : undefined}
              onClick={() => onChangeTrigger(option.value)}
              className="settings-choice-hover relative z-10 min-h-[25px] rounded-[4px] border-0 bg-transparent px-1 py-1 text-[13px]/4 font-medium text-ui-white transition-colors duration-[500ms] disabled:cursor-not-allowed disabled:opacity-35"
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// 시가총액(원)을 "200조"·"5,000억"처럼 읽기 쉬운 단위로 적는다.
function toWonLabel(won: number): string {
  if (won >= 1e12) return `${(won / 1e12).toLocaleString('ko-KR')}조`
  return `${(won / 1e8).toLocaleString('ko-KR')}억`
}

const NO_TICK_LABELS: string[] = []

export function SettingsMarketValueSection({
  tiers,
  tierRangeMinIndex,
  tierRangeMaxIndex,
  onChangeTierRange,
  showDivider = true,
  currencyUnit = '원',
}: {
  isCustom: boolean
  // 오름차순(소→초) 정렬된 시가총액 구간 정의 — GET /map/value-tiers 조회 결과(useMarketValueTiers).
  // 아직 로딩 전이면 빈 배열.
  tiers: MarketValueTierItem[]
  // tiers 배열 기준 인덱스. 이 구간(포함) 밖의 시가총액 등급은 히트맵에서 제외된다.
  tierRangeMinIndex: number
  tierRangeMaxIndex: number
  onChangeTierRange: (minIndex: number, maxIndex: number) => void
  // 위에 구분선(border-t)을 그릴지 — 고정된 Mode 칸 바로 다음에 올 때(지도 페이지)는
  // false로 꺼서 이중 구분선을 피한다.
  showDivider?: boolean
  // 제목에 한 번 적는 화폐 단위.
  currencyUnit?: CurrencyUnit
}) {
  // 저장 인덱스는 작은 금액부터, 화면은 큰 금액부터 표시한다.
  const lastTierIndex = Math.max(tiers.length - 1, 0)
  // 눈금은 금액 한 점이다 — 왼쪽 끝은 상한 없음, 그다음부터 칸마다의 하한 금액(큰 것부터), 오른쪽 끝은 0이다.
  // 그래서 어느 손잡이든 같은 눈금이면 같은 금액을 뜻한다. 등급 이름(대형주 등)은 적지 않는다(2026-12-11 사용자 결정).
  const edgeOf = (tierIndex: number) => lastTierIndex - tierIndex + 1
  const selectedLower = tiers[tierRangeMinIndex]?.thresholdValue
  const selectedUpper = tiers[tierRangeMaxIndex + 1]?.thresholdValue
  const selectedRangeLabel = selectedLower === undefined ? ''
    : selectedLower === 0 && selectedUpper === undefined ? '전체 시가총액'
    : selectedLower === 0 ? `${toWonLabel(selectedUpper!)} 미만`
    : selectedUpper === undefined ? `${toWonLabel(selectedLower)} 이상`
    : `${toWonLabel(selectedUpper)} 미만 ~ ${toWonLabel(selectedLower)} 이상`

  return (
    <div className={`settings-market-value flex flex-col text-ui-white ${showDivider ? 'mt-6 pt-8' : 'pt-3'}`}>
      <p className="flex items-center text-[15px]">
        <SettingTitle draftKeys={['heatmap.tierRangeMinIndex', 'heatmap.tierRangeMaxIndex', 'heatmap.tierRangeMinValue', 'heatmap.tierRangeMaxValue']}>{`시가총액 범위 (${currencyCode(currencyUnit)})`}</SettingTitle>
      </p>
      <SettingDescription>지도를 구성할 종목의 전일 종가 시총</SettingDescription>
      <div className="settings-subsection-list flex min-h-[90px] flex-1 items-center pb-3 text-sm">
        <div className="settings-slider-control">
          <p className="mb-2 flex min-h-[22px] justify-center text-[13px]/4 text-ui-white" aria-live="polite" aria-atomic="true">
            {selectedRangeLabel && (
              <span className="rounded-[4px] border border-ui-border bg-ui-control px-1.5 py-0.5">
                {selectedRangeLabel}
              </span>
            )}
          </p>
          <RangeSlider
            minIndex={lastTierIndex - tierRangeMaxIndex}
            maxIndex={edgeOf(tierRangeMinIndex)}
            steps={lastTierIndex + 1}
            labels={NO_TICK_LABELS}
            minGap={1}
            showTicks
            minAriaLabel="최대 시가총액 구간"
            maxAriaLabel="최소 시가총액 구간"
            onChange={(left, right) => onChangeTierRange(lastTierIndex - right + 1, lastTierIndex - left)}
            disabled={tiers.length === 0}
          />
        </div>
      </div>
    </div>
  )
}

// 버튼은 기준과 상관없이 상승·하락이다. 기준은 선택창의 `0% 대비`·`지수 대비`가 말해 준다(2026-12-09 사용자 결정).
const DIRECTION_OPTIONS: { value: StockChangeDirection; label: string }[] = [
  { value: 'rising', label: '상승' },
  { value: 'falling', label: '하락' },
]

// 종목 구성 탭의 "종목 등락 방향" — 제목 오른쪽 스위치로 켜고 끈다(끄면 전체 종목). 켜면 상승·하락 중 하나를 고른다.
// 같은 줄 맨 왼쪽 선택창으로 기준을 `0% 대비`·`지수 대비` 중에서 고른다.
// 기준과 상승·하락은 저장하고, 켜기·끄기는 이 탭의 메모리에만 둔다(모드마다 따로). 항목 높이 180px, 제목 번호는 탭의 번호를 이어서 매긴다.
export function SettingsStockChangeSection({
  enabled,
  onToggle,
  direction,
  onChangeDirection,
  basis,
  onChangeBasis,
  indexUnavailableReason,
}: StockChangeSectionState) {
  const options = DIRECTION_OPTIONS
  return (
    <div className="settings-third-stock-change settings-admin-item h-[180px] text-sm text-ui-white">
      <div className="flex max-w-full items-center justify-between text-[15px] leading-[22px]">
        <span className={`flex items-center gap-1 ${enabled ? 'text-ui-white' : 'text-ui-muted'}`}>
          <span className="settings-plain-title">등락 방향<SettingChangeDot draftKeys={['heatmap.stockChangeBasis', 'heatmap.stockChangeDirection']} /></span>
          <SettingNotSavedMark hint="새로고침하면 토글이 꺼집니다." />
        </span>
        <ToggleSwitch checked={enabled} onChange={onToggle} label="종목 등락 방향" hideLabel />
      </div>
      <SettingDescription dimmed={!enabled}>기준보다 오르거나 내린 종목만 표시</SettingDescription>
      <div className={`settings-button-area flex flex-col justify-center ${enabled ? '' : 'opacity-35'}`}>
        {/* 한 줄 세 칸 — [기준 ▾][상승][하락]. 높이는 버튼과 같은 25px, 기준 칸은 `지수 대비`가 잘리지 않게 넓히고 상승·하락은 좁힌다(2:1:1). 왼쪽부터 "0% 대비 상승"처럼 읽히게 기준을 맨 왼쪽에 둔다(2026-12-09 사용자 결정). */}
        <div className="relative grid max-w-full grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] gap-[6px] settings-control-inset">
          <SettingsDropdown
            options={[
              { key: 'zero', label: '0% 대비' },
              { key: 'index', label: '지수 대비', disabled: indexUnavailableReason !== null, hint: indexUnavailableReason ?? undefined },
            ]}
            value={basis}
            onChange={key => onChangeBasis(key)}
            ariaLabel="종목 등락 방향 기준"
            disabled={!enabled}
            brandChevron
            centerLabel
            className="w-full"
          />
          <div role="radiogroup" aria-label="종목 등락 방향 필터" aria-disabled={!enabled} className="relative col-span-2 grid grid-cols-2 gap-[6px]">
            <SlidingHighlight count={options.length} index={options.findIndex(option => option.value === direction)} className="rounded-[4px] bg-brand-surface" />
            {options.map(option => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={direction === option.value}
                disabled={!enabled}
                onClick={() => onChangeDirection(option.value)}
                className="settings-choice-hover relative z-10 min-h-[25px] rounded-[4px] border-0 bg-transparent px-1 py-1 text-[13px]/4 font-medium text-ui-white transition-colors duration-[500ms] disabled:cursor-not-allowed"
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export function SettingsExcludeSection({
  sectorFilterEnabled,
  onToggleSectorFilter,
  excludedSectors,
  onRemoveExcludedSector,
  suspendedStockCount,
  afterStockChange = false,
}: {
  // 개별 섹터를 켜고 끄는 토글이 아니라, "섹터 제외를 적용할지 말지" 자체를 한 번에 켜고 끄는 스위치.
  // 어떤 섹터를 제외 목록에 넣을지는 히트맵에서 우클릭으로 추가/이 목록에서 X로 제거하는 것으로만 관리한다.
  sectorFilterEnabled: boolean
  onToggleSectorFilter: () => void
  excludedSectors: ExcludedSector[]
  onRemoveExcludedSector: (sectorId: number) => void
  // 연속 5거래일 정지로 항상 빼는 종목 수 — 있으면 목록 맨 위에 해제할 수 없는 `거래 정지` 항목으로 보여 준다(업종 제외 스위치와 상관없이 늘 적용된다).
  suspendedStockCount?: number
  afterStockChange?: boolean
}) {
  return (
    <div className={`${afterStockChange ? 'settings-fourth-exclude' : 'settings-second-exclude'} text-ui-white mt-4 pt-6`}>
      <div className="text-sm">
        <ToggleSwitch
          checked={sectorFilterEnabled}
          onChange={onToggleSectorFilter}
          label="그룹 제외"
          labelSuffix={<SettingChangeDot draftKeys={['heatmap.sectorFilterEnabled', 'heatmap.excludedSectorKeys']} />}
          forceLabelWhite
          labelClassName="text-[15px] settings-section-num"

        />
        <SettingDescription dimmed={!sectorFilterEnabled}>그룹 박스를 우클릭 후 제외</SettingDescription>
        <ScrollArea
          className="settings-control-inset settings-exclude-list mt-[7px] h-[92px] max-h-[92px] flex-shrink-0"
        >
            {suspendedStockCount !== undefined && (
              // 업종 제외를 끄거나 켜는 것과 상관없이 항상 제외되므로 흐리게 하지 않고, 눌러도 복원되지 않는다.
              <div
                data-hint={SUSPENDED_EXCLUDE_HINT}
                className="flex h-5 w-full shrink-0 cursor-default items-center gap-1.5 pl-2 pr-1.5 text-[13px] font-medium text-[#f04452]"
              >
                {/* 다른 제외 업종 줄과 같은 자리·크기의 아이콘 — 복원할 수 없는 항목이라 흐리게 해서 이름이 같은 선에서 시작하게 맞춘다. */}
                <ReturnArrowIcon strokeWidth={2.3} className="h-3.5 w-3.5 shrink-0 text-ui-muted" aria-hidden="true" />
                <span className="min-w-0 truncate">{SUSPENDED_SECTOR_NAME}</span>
                <span className="ml-auto shrink-0 tabular-nums text-ui-muted">{toCount(suspendedStockCount)}</span>
              </div>
            )}
            {excludedSectors.map(sector => (
              // 지도 위쪽 이동 경로의 되돌아가기 버튼과 같은 모양 — 이름 앞에 되돌아가기 표시가 붙은 한 버튼이다.
              <button
                key={sector.sectorId}
                type="button"
                onClick={async () => {
                  if (!await appConfirm(`[${sector.sectorName}]\n지도로 복원하시겠습니까?`, { title: '그룹 복원' })) return
                  onRemoveExcludedSector(sector.sectorId)
                }}
                aria-label={`${sector.sectorName} 지도에 다시 표시`}
                data-hint={excludedSectorHint(sector.sectorName, sector.coveredByParent, sector.stockCount)}
                // 업종 제외 스위치를 끄면 목록이 흐려지고 눌리지 않는다(위의 거래 정지 고정 항목은 늘 적용되므로 제외한다).
                inert={!sectorFilterEnabled}
                className={`flex h-5 w-full shrink-0 cursor-pointer items-center justify-start gap-1.5 border-0 bg-transparent pl-2 pr-1.5 text-left text-[13px] font-medium text-ui-white transition-colors hover:bg-[var(--accent)]/35 ${!sectorFilterEnabled ? 'opacity-35' : sector.coveredByParent ? 'opacity-50' : ''}`}
              >
                <ReturnArrowIcon strokeWidth={2.3} className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 truncate">{sector.sectorName}</span>
                {/* 이름이 길면 말줄임표로 줄고 숫자 칸은 그대로 남는다. 상위 업종도 제외된 줄은 줄 전체를 흐리게 하며, 눌러서 복원하는 것은 그대로 된다. */}
                <span className="ml-auto shrink-0 tabular-nums text-ui-muted">{sector.stockCount === null ? '–' : toCount(sector.stockCount)}</span>
              </button>
            ))}
        </ScrollArea>
      </div>
    </div>
  )
}

export function SettingsTopPickSection({
  sectorLevelEnabled,
  availableMaxDepth,
  taxonomy,
  topPickDepth,
  topPickCount,
  topPickEnabled,
  onToggleTopPick,
  topPickMaxSelectableDepth,
  onChangeTopPickDepth,
  onChangeTopPickCount,
}: {
  sectorLevelEnabled: boolean
  availableMaxDepth: number
  taxonomy?: TaxonomyKey
  topPickDepth: number
  topPickCount: number
  topPickEnabled: boolean
  onToggleTopPick: () => void
  topPickMaxSelectableDepth: number
  onChangeTopPickDepth: (depth: number) => void
  onChangeTopPickCount: (count: number) => void
}) {
  const depthLabelCount = Math.max(availableMaxDepth, DEPTH_LABELS.length)
  const selectableDepth = taxonomy === 'KRX' || taxonomy === 'NXT' ? 1 : depthLabelCount
  const depthMetricLabels = Array.from({ length: depthLabelCount }, (_, index) => DEPTH_LABELS[index] ?? `${index + 1}차 분류`)
  const isTopPickDisabled = !sectorLevelEnabled
  const [topPickSectionHint, setTopPickSectionHint] = useState<CursorHint | null>(null)

  return (
    <div className="settings-second-top-pick settings-auto-item relative text-sm mt-6">
      <div className={`settings-auto-content ${isTopPickDisabled ? 'opacity-35' : ''}`}>
        <div className="flex max-w-full items-center justify-between">
          <span className="flex items-center text-left text-ui-white">
            <SettingTitle className="text-[15px]" help draftKeys={['heatmap.topPickEnabled', 'heatmap.topPickDepth', 'heatmap.topPickCount']}>상위 그룹 강조</SettingTitle>
            <SettingHelpBubble
              label="상위 그룹 강조"
              description={<><span className="inline-block whitespace-nowrap font-bold">{settingNumber('depthMetric')}) 그룹 지표</span>에서<br />동일 가중 등락률을 선택하면<br />동일 가중 등락률로,<br />나머지 지표를 선택하면<br />시총 가중 등락률로 순위를 매깁니다.</>}
            />
          </span>
          <ToggleSwitch
            checked={topPickEnabled}
            onChange={onToggleTopPick}
            label="상위 그룹 강조 사용"
            hideLabel
            compact
            disabled={isTopPickDisabled}
          />
        </div>
        <SettingDescription dimmed={!topPickEnabled}>등락률 상위 그룹을 강조</SettingDescription>
        <div className={`settings-slider-control relative ${topPickEnabled ? '' : 'opacity-35'} ${isTopPickDisabled || !topPickEnabled ? 'pointer-events-none' : ''}`}>
          <div className="absolute bottom-full right-0 mb-1.5">
            <SettingsDropdown
              options={TOP_PICK_COUNT_OPTIONS}
              value={String(topPickCount) as '1' | '2' | '3'}
              onChange={key => onChangeTopPickCount(Number(key))}
              ariaLabel="상위 그룹 강조 개수"
              disabled={isTopPickDisabled || !topPickEnabled}
              compact
              brandChevron
              className="w-[42px] shrink-0"
            />
          </div>
          <DepthStairSelect
            depth={topPickDepth + 1}
            labels={depthMetricLabels}
            label="상위 그룹 강조 단계"
            onChange={onChangeTopPickDepth}
            disabled={isTopPickDisabled || !topPickEnabled}
            maxSelectableIndex={Math.min(topPickMaxSelectableDepth, selectableDepth) - 1}
            single
            blockedHint={label => selectableDepth < depthLabelCount
              ? `현재 분류에는\n${label} 단계가 없습니다.`
              : `**${settingNumber('depthLevel')}) 그룹 분류 깊이**에서\n더 깊은 그룹 단계를 선택하면\n활성화됩니다.`}
          />
        </div>
      </div>
      {isTopPickDisabled && (
        <div
          className="absolute inset-0 z-10 cursor-not-allowed"
          onPointerEnter={e => setTopPickSectionHint(cursorHintFrom(e))}
          onPointerMove={e => setTopPickSectionHint(cursorHintFrom(e))}
          onPointerLeave={() => setTopPickSectionHint(null)}
          onPointerDown={e => {
            e.preventDefault()
            setTopPickSectionHint(cursorHintFrom(e))
          }}
        />
      )}
      {isTopPickDisabled && topPickSectionHint && (
        <CursorHintBubble hint={topPickSectionHint}>
          <span className="inline-block whitespace-nowrap font-bold">{settingNumber('depthLevel')}) 그룹 분류 깊이</span> 토글을 켜면<br />활성화됩니다.
        </CursorHintBubble>
      )}
    </div>
  )
}

const COLOR_OFF_NOTICE_MS = 2000

export function SettingsColorSection({
  colorScaleDraft,
  colorCustomOn,
  onChangeColorCustomOn,
  onResetColorScale,
  colorEditorProps,
  fixed = false,
}: {
  isCustom: boolean
  // 히트맵 등락률 컬러 스케일 draft(및 그 setter) — null이면 아직 서버 조회 전. 실제 히트맵/범례에
  // 쓰이는 값과 동일한 참조라, 여기서 편집하는 즉시 지도 색이 실시간으로 바뀐다(별도 미리보기 불필요).
  // admin이 아니거나 아직 로딩 전이면 이 섹션 자체가 안 보인다.
  colorScaleDraft: ColorScaleConfig | null
  // "색상 커스텀 모드" 토글 — 순수 로컬(세션스토리지) 상태. draft(=저장 대상)와는 분리돼 있어서
  // 껐다 켜도 draft에 저장해둔 값은 건드리지 않는다.
  colorCustomOn: boolean
  onChangeColorCustomOn: (on: boolean) => void
  onResetColorScale: () => void
  colorEditorProps?: ColorThresholdEditorProps | null
  fixed?: boolean
}) {
  // 색상 설정은 비로그인에게도 보인다 — 기본 색상(공개 /map/scale)으로 시작해서 바꿀 수 있고, 비로그인의
  // 변경은 서버에 저장되지 않고 이 탭의 세션에만 남는다(다른 화면 설정과 같다).
  const runWithFeedback = useContext(SettingsFeedbackContext)
  // 커스텀을 끌 때 색상 칸에 포개서 잠깐 띄우는 안내 — 눌러야 사라지는 창이 아니라 일정 시간 뒤 스스로 사라진다.
  const [colorOffNoticeVisible, setColorOffNoticeVisible] = useState(false)
  useEffect(() => {
    if (!colorOffNoticeVisible) return
    const timer = window.setTimeout(() => setColorOffNoticeVisible(false), COLOR_OFF_NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [colorOffNoticeVisible])
  if (colorScaleDraft === null) return null

  return (
    <div className="settings-first-color settings-auto-item relative text-ui-white">
      {fixed && <BlockedClickHint className="inset-0" showOnHover>등락률 색상은 [내 기준] 모드에서만 바꿀 수 있습니다.</BlockedClickHint>}
      {/* "색상 커스텀 모드" 토글을 별도 줄로 두지 않고, 제목 바로 우측에 스위치만 붙인다. 초기화 버튼(26px)은 위아래 여백을 -2px씩 줘서 줄 높이를 다른 항목의 제목 줄(22px)과 같게 둔다 — 그래야 메뉴를 바꿔도 제목·토글 위치가 같다. */}
      <div className="flex items-center justify-between">
        <p className={`flex items-center text-[15px] ${fixed ? 'opacity-35' : ''}`}>
          <SettingTitle draftKeys={['heatmap.colorCustomOn', 'heatmap.colorScale']}>등락률 색상</SettingTitle>
          <button
            type="button"
            aria-label="초기화"
            data-hint="기본값으로 초기화"
            onClick={async () => { if (await appConfirm('등락률 색상을 기본값으로 초기화하시겠습니까?', { title: '색상 초기화' })) runWithFeedback(onResetColorScale) }}
            disabled={fixed}
            className="ml-1 inline-flex h-4 w-4 shrink-0 items-center justify-center border-0 bg-transparent p-0 text-ui-muted hover:text-brand focus-visible:text-brand disabled:cursor-wait disabled:opacity-70"
          >
            <RefreshIcon className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </p>
        <div className={`flex items-center gap-3 ${fixed ? 'opacity-35' : ''}`}>
          <ToggleSwitch
            checked={colorCustomOn}
            disabled={fixed}
            onChange={() => {
              onChangeColorCustomOn(!colorCustomOn)
              setColorOffNoticeVisible(colorCustomOn)
            }}
            label="색상 범위 커스텀"
            hideLabel
          />
        </div>
      </div>
      <SettingDescription dimmed={fixed || !colorCustomOn}>등락률 구간별 종목 박스 색상</SettingDescription>
      {/* 맨 위 9칸 색상바는 9칸이 설정창 폭에 들어가지 않아 지웠다(칸 선택은 아래 막대의 손잡이·0% 표식·상승/하락 선택으로 한다). 지도 하단 범례 바는 그대로다. */}
      <div className="settings-auto-control relative">
        {colorEditorProps && (
          <div className={colorCustomOn && !fixed ? '' : 'opacity-35'} inert={fixed || !colorCustomOn}>
            <HeatmapColorThresholdEditorPanel {...colorEditorProps} />
          </div>
        )}
        {!colorCustomOn && colorOffNoticeVisible && (
          <span
            role="status"
            // 막대 바로 위(설명과 막대 사이 빈 곳)에 둔다 — 막대의 손잡이·선택 배지·눈금 글자를 가리지 않는다.
            className={`pointer-events-none absolute left-1/2 top-[-14px] z-50 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap ${HINT_BUBBLE_CLASS}`}
          >
            기본 색상이 적용됩니다.
          </span>
        )}
      </div>
    </div>
  )
}

// 강조색 선택지는 부드러운 색상 7개만 한 줄로 표시한다.
const STRONG_INDUSTRY_COLOR_OPTIONS = [
  { label: '연회색', value: '#c8ccd1' },
  ...ACCENT_PALETTE.slice(8, 12),
  { label: '연한 파랑', value: '#aabaff' },
  ACCENT_PALETTE[13],
]

export function SettingsStrongIndustryColorSection({
  color,
  onChange,
  fixed = false,
}: {
  color: string
  onChange: (color: string) => void
  fixed?: boolean
}) {
  // 색을 고르면 지도 전체가 다시 그려져 선택 링이 늦게 보이므로, 링은 누른 즉시 따로 보여 주고 지도 색 반영은 한 프레임 뒤로 미룬다(이 값은 외부 저장소라 startTransition으로는 미뤄지지 않는다).
  const [pendingColor, setPendingColor] = useState<{ value: string; base: string } | null>(null)
  const selectedColor = pendingColor && pendingColor.base === color.toLowerCase() ? pendingColor.value : color.toLowerCase()
  const pick = (value: string) => {
    if (fixed) return
    setPendingColor({ value, base: color.toLowerCase() })
    requestAnimationFrame(() => setTimeout(() => onChange(value), 0))
  }
  return (
    <div className="settings-second-strong-color flex flex-col text-ui-white pt-3">
      <p className={`flex items-center text-[15px] ${fixed ? 'opacity-35' : ''}`}>
        <SettingTitle help draftKeys={['heatmap.strongIndustryColor']}>강조 색상</SettingTitle>
        <SettingHelpBubble
          label="강조 색상"
          description={<>지도 내 그룹명(대분류)과<br /><span className="inline-block whitespace-nowrap font-bold">{settingNumber('topPick')}) 상위 그룹 강조</span>의 색상을 설정합니다.</>}
        />
      </p>
      <div className="relative flex min-h-0 flex-1 flex-col">
      {fixed && <BlockedClickHint className="inset-0" showOnHover>강조 색상은 [내 기준] 모드에서만 바꿀 수 있습니다.</BlockedClickHint>}
      <SettingDescription dimmed={fixed}>그룹명과 상위 그룹의 강조 색상</SettingDescription>
      {/* 부드러운 색상 7개만 한 줄로 배치한다. */}
      <div className="flex min-h-[82px] flex-1 items-center pb-3">
        <div className="settings-slider-control strong-color-options grid grid-cols-[repeat(7,16px)] justify-between">
          {STRONG_INDUSTRY_COLOR_OPTIONS.map(option => (
            <span key={option.value} className="group relative inline-flex">
              <button
                type="button"
                aria-label={`${option.label} 색상 선택`}
                aria-pressed={selectedColor === option.value}
                disabled={fixed}
                // 마우스·터치는 누르는 순간 바로 고르고(떼기를 기다리지 않는다), 키보드(Enter/Space)는 click(detail 0)으로 고른다.
                onPointerDown={event => { if (event.button === 0) pick(option.value) }}
                onClick={event => { if (event.detail === 0) pick(option.value) }}
                style={{ backgroundColor: option.value }}
                className={`h-[48px] w-[16px] shrink-0 border border-ui-white/45 p-0 [clip-path:polygon(50%_0,100%_18%,100%_100%,0_100%,0_18%)] disabled:cursor-not-allowed disabled:opacity-35 ${selectedColor === option.value ? 'ring-2 ring-ui-white' : ''}`}
              >
                {/* 모양은 사이트 공통 체크 아이콘, 색은 색 칸 위에서 보이도록 밝기에 따라 흰색·검정(2026-12-09 사용자 결정). 칸이 좁아 선은 굵게 둔다. */}
                {selectedColor === option.value && <CheckIcon aria-hidden="true" className="mx-auto h-3 w-3" stroke={hexToHsl(option.value).l > 45 ? 'var(--ui-surface)' : 'var(--ui-white)'} strokeWidth={3.5} />}
              </button>
              <span
                role="tooltip"
                className={`pointer-events-none invisible absolute bottom-full left-1/2 z-50 mb-1 -translate-x-1/2 whitespace-nowrap ${HINT_BUBBLE_CLASS} opacity-0 transition-opacity group-hover:visible group-hover:opacity-100`}
              >
                {option.label}
              </span>
            </span>
          ))}
        </div>
      </div>
      </div>
    </div>
  )
}

interface Props {
  // 헤더에 그대로 표시 — NavSubBar 탭 이름과 동일한 문구(MAP, GROUP 등)를 각 페이지가 그대로 넘겨준다. 안 넘기면 "설정".
  // 생략하면 페이지 이름 없이 "설정"만 표시한다(페이지 이름을 반복하는 동어 반복을 피하고 싶은 페이지용).
  pageLabel?: string
  // 고른 탭을 기억하는 이름 — 같은 pageLabel을 쓰는 화면끼리 탭 기억을 나눌 때 준다. 없으면 pageLabel을 쓴다.
  tabStorageName?: string
  // Mode에서 이 분류만 고를 수 있게 한다.
  onlyTaxonomy?: TaxonomyKey
  // onlyTaxonomy 화면에서 추가로 고를 수 있는 분류(관리자에게만 여는 내 기준 등).
  alsoTaxonomies?: readonly TaxonomyKey[]
  // 가운데(거래소) 칸이 없는 화면 — 일본·미국.
  withoutMiddle?: boolean
  // 설정 저장·초기화 기능을 제공하는 페이지에서만 헤더 버튼을 표시한다.
  showPreferenceActions?: boolean
  // 한 탭 안에 순서대로 쌓는 본문 — SUMMARY·GRAPH·SECTOR·STOCK용. 여러 탭 분류(children의
  // SettingsPanelGroup)와 같이 쓰지 않는다. plainTabLabel을 주면 단일 탭 메뉴 줄을 표시한다.
  plainContent?: ReactNode
  // 탭 하나로 구성된 페이지도 맵·어드민과 같은 메뉴 줄을 쓴다.
  plainTabLabel?: string
  // SECTOR·STOCK 화면 탭(id: custom)의 이름을 화면마다 따로 줄 때 쓴다(SECTOR는 '섹터', STOCK은 '종목'). 탭의 기억 이름표는 그대로 id를 쓴다.
  sheetTabLabel?: string
  // SECTOR·STOCK 화면 탭의 아이콘 — 상단 Sector·Stock 메뉴 아이콘과 같은 것을 준다(industry·stock-single).
  sheetTabIcon?: SettingsSectionIconName
  plainTabIcon?: SettingsSectionIconName
  sectionOrder?: readonly SettingsPanelSectionId[]
  // 한국 설정 이름으로 적은 항목·분류 칸의 저장 안 한 변경 점을 이 이름들로 찾는다(일본 지도 설정).
  draftKeyMap?: Readonly<Record<string, string>>
  sectionIconOverrides?: Partial<Record<SettingsPanelSectionId, SettingsSectionIconName>>
  sectionLabelOverrides?: Partial<Record<SettingsPanelSectionId, string>>
  onSectionChange?: (section: SettingsPanelSectionId) => void
  taxonomyAtBottom?: boolean
  // 설정창 헤더 오른쪽 끝에 놓을 표시(관리자 페이지의 경고 표시 등).
  headerRight?: ReactNode
  // 하단 Mode 선택 아래에 표시할 종목 분류 최종 변경 시각(지도 상단 표기와 같은 형식).
  snapshotTime?: string | null
  // 사이드바 열림 상태는 페이지가 관리한다.
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  // 분류 체계 선택의 탭은 페이지가 정하고, 박스 크기 선택은 종목 박스 탭에 배치한다.
  taxonomySection?: 'industry'
  isCustom?: boolean
  onToggleCustom?: () => void
  // 지도의 Mode 선택(KRX / NXT / MARKETRY) — 주면 선택 탭이 이 값을 쓰고, 안 주면 isCustom으로 KRX/MARKETRY만 고른다.
  taxonomy?: TaxonomyKey
  strongIndustryColor?: string
  onSelectTaxonomy?: (taxonomy: TaxonomyKey) => void
  // 지도 페이지의 현재/전체 종목 수를 제목 바로 옆에 표시한다.
  stockCountLabel?: string
  onRequestLogin?: () => void
  // 설정창이 화면 왼쪽에 붙어 있는지. 좌우 이동 버튼은 상단 영역(NavBarPageActions)에 있다(2026-12-19).
  isOnLeft?: boolean
  // 실제로 보여줄 옵션 섹션들 — 페이지가 자기한테 유효한 Settings*Section만 골라 조립한다.
  // 아무것도 안 넘기면(요약/어드민처럼 이 설정이 전혀 적용 안 되는 페이지) 헤더만 있는 빈 사이드바가 된다.
  children?: ReactNode
}

// 팝업이 아니라 실제 렌더링 영역을 왼쪽으로 밀어내는 도킹형 사이드바 — 헤더 + 스크롤 바디만 그리는
// 껍데기고, 실제 옵션 내용은 전부 위 Settings*Section들을 children으로 조립해서 채운다.
function isSettingsPanelGroup(node: ReactNode): node is ReactElement<SettingsPanelGroupProps> {
  if (!isValidElement<SettingsPanelGroupProps>(node)) return false
  // Vite 갱신 전후의 함수 참조가 달라도 탭 그룹으로 유지한다.
  return node.type === SettingsPanelGroup || (
    typeof node.type === 'function' && (
      ('displayName' in node.type && node.type.displayName === 'SettingsPanelGroup')
      || node.type.name === 'SettingsPanelGroup'
    )
  )
}

export default function SettingsPanel({
  pageLabel,
  tabStorageName,
  onlyTaxonomy,
  alsoTaxonomies,
  withoutMiddle,
  showPreferenceActions = true,
  sectionOrder,
  sectionIconOverrides,
  sectionLabelOverrides,
  draftKeyMap,
  onSectionChange,
  taxonomyAtBottom = false,
  headerRight,
  snapshotTime,
  taxonomySection = 'industry',
  isOpen,
  isCustom,
  onToggleCustom,
  taxonomy,
  strongIndustryColor,
  onSelectTaxonomy,
  stockCountLabel,
  onRequestLogin,
  isOnLeft = false,
  plainContent,
  plainTabLabel,
  sheetTabLabel,
  sheetTabIcon,
  plainTabIcon,
  children,
}: Props) {
  const isLoggedIn = useIsLoggedIn()
  const { pathname, search, hash } = useLocation()
  const { requireLogin } = useLoginGate()
  const requestLogin = () => {
    if (onRequestLogin) onRequestLogin()
    else void requireLogin(`${pathname}${search}${hash}`)
  }
  const { data: preferences, commitPreferences, isLoaded: preferencesLoaded } = useCustomPreferences()
  const selectedTaxonomy: TaxonomyKey = taxonomy ?? (isCustom ? 'MARKETRY' : 'KRX')
  const settingsProfile: SettingsProfile = selectedTaxonomy === 'MARKETRY'
    ? 'marketry'
    : selectedTaxonomy === 'MINE' ? 'mine' : 'exchange'
  const draftScope: DraftScope = draftKeyMap ? draftScopeOfKeyMap(draftKeyMap) : settingsProfile
  const hasDrafts = useHasDrafts(draftScope)
  const [isPreferenceFeedbackVisible, setIsPreferenceFeedbackVisible] = useState(false)
  const [isSavingPreferences, setIsSavingPreferences] = useState(false)
  const isPreferenceFeedbackActive = isPreferenceFeedbackVisible || isSavingPreferences
  const preferenceFeedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (preferenceFeedbackTimerRef.current !== null) clearTimeout(preferenceFeedbackTimerRef.current)
  }, [])
  const runPreferenceAction = (action: () => void) => {
    if (preferenceFeedbackTimerRef.current !== null) return
    // 설정 반영은 즉시 실행하고, 로딩 화면만 공통 시간 동안 유지한다.
    setIsPreferenceFeedbackVisible(true)
    preferenceFeedbackTimerRef.current = setTimeout(() => {
      preferenceFeedbackTimerRef.current = null
      setIsPreferenceFeedbackVisible(false)
    }, REFRESH_FEEDBACK_MIN_DURATION_MS)
    action()
  }
  // 로그인 사용자는 서버 저장값이 오기 전까지 설정창 값을 흐리게 두고 조작을 막는다(기본값이 저장값처럼 보이는 것을 막기 위해).
  // 서버가 끝내 응답하지 않으면 SETTINGS_LOAD_WAIT_MS 뒤에는 풀어 준다.
  const [loadWaitExpired, setLoadWaitExpired] = useState(false)
  const waitingForPreferences = isLoggedIn && !preferencesLoaded && !loadWaitExpired
  useEffect(() => {
    if (!isLoggedIn || preferencesLoaded) return
    const timer = setTimeout(() => setLoadWaitExpired(true), SETTINGS_LOAD_WAIT_MS)
    return () => clearTimeout(timer)
  }, [isLoggedIn, preferencesLoaded])
  // 지금 Mode의 화면 설정을 지워 기본값으로 초기화한다. 태그와 제외 그룹은 남긴다.
  const resetToDefaults = async () => {
    if (!preferences) return
    const taxonomyName = TAXONOMY_NAMES[selectedTaxonomy].title
    if (!await appConfirm(`[${taxonomyName}] 모드의 설정을 초기화하시겠습니까?`, {
      title: '설정 초기화',
      mutedMessage: '한국, 일본, 대만, 미국에 모두 적용됩니다.',
      followupMessage: '링크는 그대로 남습니다.\n설정창 위치 등 이 브라우저의 화면 설정도 처음으로 돌아갑니다.',
      followupTone: 'gray',
    })) return
    const entries: Array<[string, unknown]> = Object.keys(preferences).filter(key => isResettableSetting(key, settingsProfile)).map(key => [key, undefined])
    // 색상 구간을 지우면 예전 자리에 저장한 색이 다시 보이므로 기본 색을 저장한다.
    if (settingsProfile === 'mine') entries.push([COLOR_SCALE_SETTING_KEY, createDefaultColorScale()])
    setIsSavingPreferences(true)
    runPreferenceAction(() => {
      commitPreferences(entries)
        .then(() => {
          discardDrafts(draftScope)
          if (settingsProfile === 'mine') colorScaleDraftSession.replace(createDefaultColorScale())
          // 상단에 있던 브라우저 초기화 버튼을 여기로 합쳤다(2026-12-19 사용자 결정): 이 브라우저의 화면 설정(설정창 위치·캡처창 선택 등)도 비우고 새로 그린다.
          resetBrowserScreenSettings()
        })
        .catch(() => appAlert('설정을 초기화하지 못했습니다.\n잠시 후 다시 시도해 주세요.', { title: '초기화 실패' }))
        .finally(() => setIsSavingPreferences(false))
    })
  }
  const tabStorageKey = `settingsPanel.tab.${tabStorageName ?? pageLabel ?? 'Settings'}`
  const [activeSection, setActiveSection] = useState<SettingsPanelSectionId>(() => {
    try {
      return (readSettingStorage(tabStorageKey) as SettingsPanelSectionId | null) ?? sectionOrder?.[0] ?? 'composition'
    } catch {
      return sectionOrder?.[0] ?? 'composition'
    }
  })
  // 닫힐 때 사라지는 모습을 보여주려고, isOpen이 꺼져도 닫기 애니메이션이 끝날 때까지는 화면에 남겨 둔다.
  // animated는 열림 상태가 한 번이라도 바뀐 뒤에만 켜서, 페이지를 처음 열 때 이미 열려 있는 설정창은 애니메이션 없이 보인다.
  const [mounted, setMounted] = useState(isOpen)
  const [animated, setAnimated] = useState(false)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen)
    setAnimated(true)
    if (isOpen) setMounted(true)
  }
  // 좌우를 바꿀 때는 여닫기 애니메이션을 다시 틀지 않는다. 틀면 여백이 -300px부터 다시 늘어나 지도가 그동안 계속 다시 계산된다.
  const [prevIsOnLeft, setPrevIsOnLeft] = useState(isOnLeft)
  if (isOnLeft !== prevIsOnLeft) {
    setPrevIsOnLeft(isOnLeft)
    if (isOpen) setAnimated(false)
  }
  useEffect(() => {
    if (isOpen || !mounted) return
    const timer = window.setTimeout(() => setMounted(false), SIDEBAR_ANIMATION_MS)
    return () => window.clearTimeout(timer)
  }, [isOpen, mounted])
  // 관리자 전용 탭은 호출부가 실수로 넘겨도 관리자 세션이 아니면 그리지 않는다(서버도 /api/admin/**은 ADMIN만 허용한다).
  const session = useSession().data
  const isAdminSessionNow = isAdminSession(session)
  const isAdminPage = isAdminSessionNow && ['Banner', 'Dashboard', 'Member', 'Message'].includes(pageLabel ?? '')
  // 공통 설정 탭은 2026-11-16부터 누구나 본다(사용자 결정). 색상은 그대로 보라색이다.
  const canSeeSpecialSections = true
  const childNodes = Children.toArray(children)
  const sectionContent = new Map<SettingsPanelSectionId, ReactNode[]>()
  const addSectionContent = (section: SettingsPanelSectionId, content: ReactNode) => {
    const existing = sectionContent.get(section) ?? []
    existing.push(content)
    sectionContent.set(section, existing)
  }

  for (const node of childNodes) {
    if (!isSettingsPanelGroup(node)) continue
    addSectionContent(node.props.section, node.props.children)
  }

  // 기존 페이지에서 아직 group wrapper를 붙이지 않은 아이들은 종목 구성 탭에 넣어 이전 호출부도
  // 계속 표시한다. 각 페이지 통합이 끝나면 모든 설정이 명시적인 group 아래에 놓인다.
  const ungroupedNodes = childNodes.filter(node => !isSettingsPanelGroup(node))
  if (ungroupedNodes.length > 0) addSectionContent('composition', ungroupedNodes)
  const hasTaxonomySelector = Boolean(taxonomy && onSelectTaxonomy) || (typeof isCustom === 'boolean' && Boolean(onToggleCustom))
  const [isMemberInfoOpen, setIsMemberInfoOpen] = useState(false)
  const closeMemberInfo = useCallback(() => setIsMemberInfoOpen(false), [])
  const handleSelectTaxonomy = onSelectTaxonomy ?? (() => onToggleCustom?.())

  const availableSections = SETTINGS_SECTIONS.filter(section => sectionContent.has(section.id) && (isAdminSessionNow || !ADMIN_ONLY_SECTIONS.has(section.id)) && (canSeeSpecialSections || !SPECIAL_SECTIONS.has(section.id))).map(section => (section.id === 'custom' ? { ...section, label: sheetTabLabel ?? section.label, icon: sheetTabIcon ?? section.icon } : section))
  if (sectionOrder) {
    availableSections.sort((a, b) => sectionOrder.indexOf(a.id) - sectionOrder.indexOf(b.id))
  }
  const selectedSection = availableSections.find(section => section.id === activeSection) ?? availableSections[0]
  const selectedSectionId = selectedSection?.id
  useEffect(() => {
    if (selectedSectionId) onSectionChange?.(selectedSectionId)
  }, [onSectionChange, selectedSection, selectedSectionId])
  const menuSections = plainContent && plainTabLabel
    ? [{ id: 'plain' as const, label: plainTabLabel, icon: plainTabIcon ?? null }]
    : availableSections
  const isNonScrollingSection = !taxonomyAtBottom && (selectedSection?.id === 'industry')

  // 닫혀있을 땐 아예 렌더링하지 않는다(트리거 버튼은 더 이상 이 컴포넌트가 아니라 호출부가 따로 그린다).
  if (!isOpen && !mounted) return null
  const sideName = isOnLeft ? 'left' : 'right'
  const animationClass = !animated ? '' : isOpen ? `settings-panel-enter-${sideName}` : `settings-panel-leave-${sideName} pointer-events-none`

  // 내 기준에서 바꾼 값은 임시값이라 저장을 눌러야 계정에 저장된다. 초기화는 임시값을 버리고 저장값으로 돌아간다. 비로그인은 저장할 곳이 없어 로그인 창을 띄운다.
  // 오른쪽으로 7px 당겨(-mr-[7px]) 되돌리기·저장 아이콘의 중심을 상단 F11·설정 아이콘 중심선에 맞춘다.
  // 거래소·MARKETRY 모드는 값을 바꾸면 계정에 바로 저장되므로 저장·되돌리기 아이콘을 두지 않는다(사용자 결정 2026-11-16). 내 기준·일본·미국은 그대로 둔다.
  const showSaveRevert = draftScope !== 'marketry' && draftScope !== 'exchange'
  const preferenceActions = showPreferenceActions && showSaveRevert ? (
    <div className="-mr-[7px] ml-auto flex shrink-0 items-center gap-1">
      <button type="button" aria-label="초기화" data-hint="저장값으로 되돌리기" data-hint-above disabled={isPreferenceFeedbackActive} onClick={async () => {
          if (hasDrafts && await appConfirm('현재 분류의 기존 저장값으로 되돌리시겠습니까?', { title: '되돌리기' })) runPreferenceAction(() => discardDrafts(draftScope))
        }} className="group relative flex h-6 w-6 items-center justify-center border-0 bg-transparent p-0 text-ui-muted outline-none transition-colors hover:text-brand focus-visible:text-brand disabled:opacity-50">
        <HistoryIcon className="h-5 w-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="저장"
        // 비로그인도 같은 툴팁이 뜨고, 누르면 로그인 창이 열린다.
        data-hint="변경값으로 저장하기"
        data-hint-above
        disabled={isPreferenceFeedbackActive}
        onClick={async () => {
          if (!isLoggedIn) { requestLogin(); return }
          if (!hasDrafts) return
          if (!preferencesLoaded) {
            appAlert('저장된 설정을 아직 불러오지 못했습니다.\n잠시 후 다시 시도해 주세요.', { title: '불러오기 실패' })
            return
          }
          const taxonomyName = TAXONOMY_NAMES[selectedTaxonomy].title
          if (!await appConfirm(`[${taxonomyName}] 모드의 변경사항을 저장하시겠습니까?`, { title: `[${taxonomyName}] 저장하기` })) return
          // 저장에 실패하면 임시값은 그대로 남아 있으니 알리고, 사용자가 다시 저장하게 한다.
          setIsSavingPreferences(true)
          runPreferenceAction(() => {
            commitDrafts(commitPreferences, draftScope)
              .catch(() => appAlert('저장하지 못했습니다.\n변경한 값은 그대로 남아 있으니 잠시 후 다시 저장해 주세요.', { title: '저장 실패' }))
              .finally(() => setIsSavingPreferences(false))
          })
        }}
        className="group relative flex h-6 w-6 items-center justify-center border-0 bg-transparent p-0 text-ui-muted outline-none transition-colors hover:text-brand focus-visible:text-brand disabled:opacity-50"
      >
        {hasDrafts && <span aria-hidden="true" className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-brand" />}
        {/* 좌우 대칭 디스켓 — 위쪽 셔터와 아래쪽 라벨이 가운데에 있고 접힌 모서리가 없다. 오른쪽 위 청록 점(변경 있음)과 겹치는 모양이 없다. */}
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
          <path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 3v5h10V3M7 21v-8h10v8" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  ) : null

  return (
    // 바깥 감싸개: 지도 쪽 가장자리 가운데에 튀어나오는 좌우 이동 탭을 패널(overflow-hidden) 밖에 그리려고 둔다. 슬라이드 애니메이션도 여기에 붙는다.
    <div data-settings-panel-shell className={`relative z-20 flex shrink-0 ${animationClass}`}>
    <div
      data-settings-panel
      data-settings-profile={hasTaxonomySelector ? settingsProfile : undefined}
      className="relative tabular-nums select-none flex w-[300px] shrink-0 flex-col overflow-hidden border border-ui-border bg-ui-panel"
      style={{ '--accent': 'var(--panel-gray)', '--accent-hover': 'var(--ui-white)', '--accent-light': 'var(--panel-gray)', '--mine-accent': strongIndustryColor ?? '#fff59d' } as CSSProperties}
    >
      {/* 머리 줄 아래부터 지도 시작까지(구분선 + 툴바 줄 + 구분선)와 같은 높이라 아래 선이 지도 윗선과 맞는다. 제목과 헤더 조작부는 세로 가운데 둔다. */}
      <SettingsPanelHeader>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <p className="font-roboto-latin flex h-7 w-[88px] min-w-[88px] items-center whitespace-nowrap uppercase text-lg font-bold leading-none text-ui-white">
            {/* 제목 칸은 가장 긴 제목(Summary)에 맞춘 고정 폭(88px)이라 모든 페이지에서 옆의 종목/업종 배지가 같은 자리에 온다. */}
            {/* 아래 Mode 제목 앞의 막대와 같은 모양·같은 자리(왼쪽 여백 16px)다. */}
            <span aria-hidden="true" className={`mr-[6px] inline-block h-5 w-1 shrink-0 rounded-sm ${isAdminPage ? 'bg-admin-only' : 'bg-brand'}`} />
            {isAdminPage ? 'Admin' : pageLabel ?? '설정'}
          </p>
          {stockCountLabel && (
            <span className={`ml-auto ${hasTaxonomySelector ? 'mr-[6px]' : 'mr-[23px]'} flex h-7 w-[7.5rem] shrink-0 items-center whitespace-nowrap text-sm leading-none text-ui-muted`}>
              <CountLabelWithBadge label={stockCountLabel} alignEnd />
            </span>
          )}
          {/* i 아이콘은 종목 배지 바로 오른쪽. 배지 오른쪽 23px 자리(아이콘 20px + 3px)를 그대로 써서 배지 위치는 바뀌지 않는다. */}
          {stockCountLabel && hasTaxonomySelector && (
            <span className="mr-[3px] flex">
              <SettingsMemberInfoButton open={isMemberInfoOpen} onToggle={() => setIsMemberInfoOpen(open => !open)} />
            </span>
          )}
        </div>
        {!(taxonomyAtBottom && hasTaxonomySelector) && preferenceActions}
        {headerRight && <div className="-mr-[7px] ml-auto flex shrink-0 items-center">{headerRight}</div>}
      </SettingsPanelHeader>
      {isMemberInfoOpen && stockCountLabel && hasTaxonomySelector && <SettingsMemberInfoPopover onClose={closeMemberInfo} />}
      {menuSections.length > 0 && (
      <SettingsPanelTabList ariaLabel={pageLabel ? `${pageLabel} 설정 분류` : '설정 분류'}>
          {menuSections.map(section => {
            const selected = section.id === 'plain' || section.id === selectedSection?.id
            const icon = section.id === 'plain' ? section.icon : sectionIconOverrides?.[section.id] ?? section.icon
            return (
              <button
                key={section.id}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`settings-panel-${section.id}`}
                id={`settings-tab-${section.id}`}
                onClick={() => {
                  if (section.id === 'plain') return
                  setActiveSection(section.id)
                  onSectionChange?.(section.id)
                  writeSettingStorage(tabStorageKey, section.id)
                }}
                className={`group relative box-border flex h-full min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-1 border-0 bg-transparent px-1 py-[5px] text-[12px] leading-tight transition-[color,opacity] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[var(--accent)] ${
                    ADMIN_ONLY_SECTIONS.has(section.id) ? selected ? 'text-admin-only' : 'text-admin-only/50 hover:text-admin-only' : selected ? 'text-brand' : 'text-ui-muted hover:text-ui-white'
                }`}
              >
                <span className="relative inline-flex shrink-0">
                  {icon ? <SettingsSectionIcon
                  icon={icon}
                  className={`${SETTINGS_PANEL_TAB_ICON_CLASS} transition-colors ${icon === 'industry' ? 'scale-90' : icon === 'ad' ? 'scale-[1.2]' : ''} ${ADMIN_ONLY_SECTIONS.has(section.id) ? selected ? 'text-admin-only' : 'text-admin-only/50 group-hover:text-admin-only group-focus-visible:text-admin-only' : ''}`}
                  strokeWidth={icon === 'industry' ? 1.22 : icon === 'ad' ? 0.92 : 1.1}
                /> : <span aria-hidden="true" className={`${SETTINGS_PANEL_TAB_ICON_CLASS} shrink-0`} />}
                  {section.id !== 'plain' && <SettingTabDot sectionId={section.id} profile={settingsProfile} dotsEnabled={showPreferenceActions} keyMap={draftKeyMap ?? null} />}
                </span>
                <span className="max-w-full truncate font-bold">{section.id === 'plain' ? section.label : sectionLabelOverrides?.[section.id] ?? section.label}</span>
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-1/2 h-0.5 w-10 -translate-x-1/2 ${ADMIN_ONLY_SECTIONS.has(section.id) ? 'bg-admin-only' : 'bg-brand'} transition-opacity ${selected ? 'opacity-100' : 'opacity-0'}`}
                />
              </button>
            )
          })}
      </SettingsPanelTabList>
      )}
      {/* 로딩은 헤더·탭과 하단 업종 분류 사이의 설정 본문 영역만 덮는다. */}
      <div aria-busy={isPreferenceFeedbackActive || undefined} className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="contents" inert={isPreferenceFeedbackActive || undefined}>
      {plainContent && (
        <ScrollArea overlay scrollLabel="설정 내용" className="min-h-0 flex-1">
          <div role={plainTabLabel ? 'tabpanel' : undefined} id={plainTabLabel ? 'settings-panel-plain' : undefined} aria-labelledby={plainTabLabel ? 'settings-tab-plain' : undefined} data-align-second-heading className="settings-section-list settings-plain-content settings-panel-tab-content px-[22px] pt-3 pb-8 text-sm">
            {plainContent}
          </div>
        </ScrollArea>
      )}
      {!plainContent && availableSections.length === 0 && <div className="min-h-0 flex-1" />}
      <SettingsFeedbackContext.Provider value={runPreferenceAction}>
      <SettingsProfileContext.Provider value={settingsProfile}>
      <SettingsDraftDotsContext.Provider value={showPreferenceActions}>
      <SettingsDraftKeyMapContext.Provider value={draftKeyMap ?? null}>
      {selectedSection && (
        // 마지막 항목 아래의 빈 여백(41px)은 스크롤 길이에서 뺀다 — 여백만 넘칠 때 스크롤바가 생기지 않게 한다. 화면이 넉넉하면 여백과 끝 구분선이 그대로 보인다.
        <ScrollArea overlay scrollLabel="설정 내용" className="min-h-0 flex-1" contentClassName={taxonomyAtBottom ? 'min-h-full overflow-hidden' : undefined}>
          <div
            role="tabpanel"
            id={`settings-panel-${selectedSection.id}`}
            aria-labelledby={`settings-tab-${selectedSection.id}`}
            data-align-second-heading={taxonomyAtBottom || undefined}
            aria-busy={waitingForPreferences || undefined}
            inert={waitingForPreferences || undefined}
            className={`${waitingForPreferences ? 'opacity-35 transition-opacity' : ''} settings-section-list settings-panel-tab-content px-[22px] text-sm ${selectedSection.id === 'graph' || selectedSection.id === 'custom' || selectedSection.id === 'adminOps' || selectedSection.id === 'adminManage' || selectedSection.id === 'adminBanner' ? 'settings-plain-content pt-3' : ''} ${ADMIN_ONLY_SECTIONS.has(selectedSection.id) ? 'settings-admin-section' : ''} ${
              isNonScrollingSection ? 'pb-2' : taxonomyAtBottom ? 'pb-8 -mb-[41px]' : 'pb-8'
            }`}
          >
            {!taxonomyAtBottom && selectedSection.id === taxonomySection && hasTaxonomySelector && (
              <SettingsTaxonomySelector taxonomy={selectedTaxonomy} onSelectTaxonomy={handleSelectTaxonomy} />
            )}
            {sectionContent.get(selectedSection.id)?.map((content, index) => <Fragment key={index}>{content}</Fragment>)}
            {selectedSection.id === 'special' && hasTaxonomySelector && isLoggedIn && (
              <div className="settings-plain-content settings-section-plain-items">
                <SettingsResetSection disabled={isPreferenceFeedbackActive} onReset={() => void resetToDefaults()} />
              </div>
            )}
          </div>
        </ScrollArea>
      )}
      </SettingsDraftKeyMapContext.Provider>
      </SettingsDraftDotsContext.Provider>
      </SettingsProfileContext.Provider>
      </SettingsFeedbackContext.Provider>
      </div>
      {isPreferenceFeedbackActive && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-ui-panel [container-type:size]">
          <Spinner showLogo className="aspect-square w-[min(80cqw,80cqh)] shrink-0" />
        </div>
      )}
      </div>
      {taxonomyAtBottom && hasTaxonomySelector && (
        <>
          <SettingsTaxonomySelector taxonomy={selectedTaxonomy} onSelectTaxonomy={handleSelectTaxonomy} atBottom actions={preferenceActions} snapshotTime={snapshotTime} onlyTaxonomy={onlyTaxonomy} alsoTaxonomies={alsoTaxonomies} withoutMiddle={withoutMiddle} ownDraftKeys={draftKeyMap ? Object.values(draftKeyMap) : undefined} />
        </>
      )}
    </div>
    </div>
  )
}
