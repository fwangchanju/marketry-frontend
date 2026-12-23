import { readSettingStorage, writeSettingStorage } from '@/utils/settingsStorageGate'
import { SlidingHighlight } from '@/components/SlidingHighlight'
import { CountLabelWithBadge } from '@/components/KindBadge'
import ScrollArea from '@/components/ScrollArea'
import { Children, Fragment, isValidElement, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { SettingsMemberInfoButton, SettingsMemberInfoPopover } from '@/components/SettingsMemberInfo'
import SettingsSectionIcon, { type SettingsSectionIconName } from '@/components/SettingsSectionIcon'
import { SETTINGS_PANEL_TAB_ICON_CLASS, SettingsPanelHeader, SettingsPanelShell, SettingsPanelTabList } from '@/components/SettingsPanelChrome'
import { HistoryIcon } from '@/components/icons/AppIcons'
import { FONT_BAR_TIME_SHAPE } from '@/components/FontStyle'
import { TAXONOMY_SELECT_TITLE, TAXONOMY_NAMES, type TaxonomyKey } from '@/utils/taxonomyNames'
import { MARKET_MAP_SNAPSHOT_PLACEHOLDER_ISO, toSnapshotDateLabel, toSnapshotTimeOnlyLabel } from '@/utils/format'
import { useIsLoggedIn, useSession } from '@/hooks/useSession'
import { useLoginGate } from '@/hooks/useLoginGate'
import { useUserPreferences } from '@/hooks/useUserPreferences'
import { commitDrafts, discardDrafts, draftScopeOfKeyMap, useHasDraftForKeys, useHasDrafts, type DraftScope } from '@/utils/settingsDraft'
import { COLOR_SCALE_SETTING_KEY, isResettableSetting, type SettingsProfile } from '@/utils/settingsSchema'
import { resetBrowserScreenSettings } from '@/utils/resetBrowserScreenSettings'
import { createDefaultColorScale } from '@/utils/heatmapColorScale'
import { colorScaleDraftSession } from '@/utils/colorScaleDraftSession'
import Spinner from '@/components/Spinner'
import { REFRESH_FEEDBACK_MIN_DURATION_MS } from '@/utils/uiFeedback'
import { appAlert, appConfirm } from '@/utils/appDialogBus'
import { isAdminSession } from '@/utils/adminAccess'
import { exchangeNameOf } from '@/utils/markets'
import { SETTINGS_TAB_PREFIX } from '@/utils/storageKeys'
import { type SettingsPanelSectionId, SETTINGS_SECTIONS, ADMIN_ONLY_SECTIONS, SPECIAL_SECTIONS } from '@/components/settings/settingsSections'
import { BlockedClickHint } from '@/components/settings/CursorHintBubble'
import { SettingHelpBubble, SettingDescription, SettingTabDot } from '@/components/settings/SettingItemParts'
import { SettingsFeedbackContext, SettingsProfileContext, SettingsDraftDotsContext, SettingsDraftKeyMapContext } from '@/components/settings/settingsContexts'

interface SettingsPanelGroupProps {
  section: SettingsPanelSectionId
  children?: ReactNode
}

// 각 페이지가 자기 설정을 참조 탭 아래에 배치한다. SettingsPanel는 활성 탭의 그룹만 렌더링한다.
export function SettingsPanelGroup({ children }: SettingsPanelGroupProps) {
  return <>{children}</>
}
SettingsPanelGroup.displayName = 'SettingsPanelGroup'
const SETTINGS_LOAD_WAIT_MS = 4000
// 하단 업종 분류·좌우 이동 버튼·분류 선택 버튼 영역은 앞으로도 항상 같은 배경색을 사용한다.
const TAXONOMY_BACKGROUND_COLOR = 'var(--ui-panel)'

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
  isMine?: boolean
  onToggleMine?: () => void
  // 지도의 Mode 선택(KRX / NXT / MARKETRY) — 주면 선택 탭이 이 값을 쓰고, 안 주면 isMine으로 KRX/MARKETRY만 고른다.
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

// 팝업이 아니라 실제 렌더링 영역을 왼쪽으로 밀어내는 도킹형 사이드바 — 헤더 + 스크롤 바디만 그리는 껍데기다.
// 실제 항목은 settings 폴더의 Settings*Section을 각 페이지가 children으로 골라 조립한다(페이지마다 쓰는 항목이 달라서).
// 새 항목은 그 폴더의 알맞은 파일에 섹션을 더해 끼워 넣고, 이 껍데기와 다른 섹션은 건드리지 않는다.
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
  isMine,
  onToggleMine,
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
  const { data: preferences, commitPreferences, isLoaded: preferencesLoaded } = useUserPreferences()
  const selectedTaxonomy: TaxonomyKey = taxonomy ?? (isMine ? 'MARKETRY' : 'KRX')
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
  const tabStorageKey = `${SETTINGS_TAB_PREFIX}${tabStorageName ?? pageLabel ?? 'Settings'}`
  const [activeSection, setActiveSection] = useState<SettingsPanelSectionId>(() => {
    try {
      return (readSettingStorage(tabStorageKey) as SettingsPanelSectionId | null) ?? sectionOrder?.[0] ?? 'composition'
    } catch {
      return sectionOrder?.[0] ?? 'composition'
    }
  })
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
  const hasTaxonomySelector = Boolean(taxonomy && onSelectTaxonomy) || (typeof isMine === 'boolean' && Boolean(onToggleMine))
  const [isMemberInfoOpen, setIsMemberInfoOpen] = useState(false)
  const closeMemberInfo = useCallback(() => setIsMemberInfoOpen(false), [])
  const handleSelectTaxonomy = onSelectTaxonomy ?? (() => onToggleMine?.())

  const availableSections = SETTINGS_SECTIONS.filter(section => sectionContent.has(section.id) && (isAdminSessionNow || !ADMIN_ONLY_SECTIONS.has(section.id)) && (canSeeSpecialSections || !SPECIAL_SECTIONS.has(section.id))).map(section => (section.id === 'sheet' ? { ...section, label: sheetTabLabel ?? section.label, icon: sheetTabIcon ?? section.icon } : section))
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
    <SettingsPanelShell isOpen={isOpen} isOnLeft={isOnLeft}>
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
            className={`${waitingForPreferences ? 'opacity-35 transition-opacity' : ''} settings-section-list settings-panel-tab-content px-[22px] text-sm ${selectedSection.id === 'graph' || selectedSection.id === 'sheet' || selectedSection.id === 'adminOps' || selectedSection.id === 'adminManage' || selectedSection.id === 'adminBanner' ? 'settings-plain-content pt-3' : ''} ${ADMIN_ONLY_SECTIONS.has(selectedSection.id) ? 'settings-admin-section' : ''} ${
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
    </SettingsPanelShell>
  )
}
