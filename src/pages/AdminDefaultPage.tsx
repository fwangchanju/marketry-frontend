import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'
import { SETTINGS_ACTION_CLASS } from '@/utils/settingsActionClass'
import { useCallback, useEffect, useRef, useState } from 'react'
import { adminMenu } from '@/utils/marketMenu'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getAdminDefaults, saveAdminDefaults } from '@/api/adminDefaults'
import NavBar from '@/components/NavBar'
import NavSubBar from '@/components/NavSubBar'
import NavBarPageActions from '@/components/NavBarPageActions'
import MainAreaLoading from '@/components/MainAreaLoading'
import Spinner from '@/components/Spinner'
import PageMainFrame from '@/components/PageMainFrame'
import Toolbar from '@/components/Toolbar'
import ToolbarModeText from '@/components/ToolbarModeText'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import { InfoPageHeading } from '@/components/InfoDocument'
import TelegramImageSettings, { CommonDefaultSettings, type CommonDefaultValues, type DefaultModeProfile } from '@/components/TelegramImageSettings'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import ScreenshotModal from '@/components/ScreenshotModal'
import { useKoreaSettings } from '@/markets/useKoreaSettings'
import { useMarketValueTiers } from '@/hooks/useMarketValueTiers'
import { useNativeFullscreen } from '@/hooks/useNativeFullscreen'
import { useSettingsPanelSide } from '@/hooks/useSettingsPanelSide'
import { useSession } from '@/hooks/useSession'
import type { TelegramImageValues } from '@/hooks/useTelegramImageSetting'
import { useDefaultPreferences, type DefaultProfiles } from '@/hooks/useDefaultPreferences'
import { useCustomPreferences } from '@/hooks/useCustomPreferences'
import { useDefaultTagRows } from '@/hooks/useDefaultTagRows'
import { TAG_MARKETS } from '@/utils/defaultTagRows'
import { STOCK_CHART_TRIGGER_KEY, STOCK_POPUP_ON_HOVER_KEY, profileDefaultForSettingKey, readSavedSetting } from '@/utils/settingsSchema'
import { SNAPSHOT_MARKET_VALUE_DEFAULT_MIN } from '@/utils/snapshotMarketValue'
import { isAdminSession } from '@/utils/adminAccess'
import { appAlert, appConfirm } from '@/utils/appDialogBus'
import { settingDefaultsFor } from '@/utils/settingDefaults'
import { defaultExcludedTierLabels } from '@/utils/marketValueTier'
import { screenshotElementToClipboard, copyDataUrlToClipboard } from '@/utils/screenshotToClipboard'
import type { MarketValueTierItem } from '@/types/api'

type DefaultProfile = DefaultModeProfile | 'common'
type LoadState = 'idle' | 'loading' | 'ready' | 'error'
const MODE_PROFILES: DefaultModeProfile[] = ['marketry', 'exchange', 'mine']
const PROFILE_LABELS = { marketry: 'MARKETRY', exchange: '거래소', mine: '내 기준' } as const
// 거래소 MODE의 국가별 분류 출처(사이트 국가 순서). 모두 대분류만 있어 기본값은 네 국가가 같이 쓴다(2026-12-12 사용자 확인).
const EXCHANGE_SOURCES = [['KR', '한국거래소'], ['JP', '야후파이낸스'], ['TW', '대만거래소'], ['US', '야후파이낸스']] as const
// 한국이 아닌 국가의 시가총액 범위 — 그 국가 화면의 처음 값(SNAPSHOT_MARKET_VALUE_DEFAULT_MIN)과 같은 순서다.
const OTHER_TIER_MARKETS = [
  { market: 'japan', unit: 'JPY' },
  { market: 'taiwan', unit: 'TWD' },
  { market: 'usa', unit: 'USD' },
] as const
const TIER_ITEMS = ['tierRangeMinValue', 'tierRangeMaxValue'] as const
const COMMON_CODE_DEFAULTS: CommonDefaultValues = { stockPopupOnHover: false, stockChartTrigger: 'rightClick' }

type ProfileSnapshot = {
  values: TelegramImageValues
  tierRangeMinIndex: number
  tierRangeMaxIndex: number
  avgChangeRateUseSimple: boolean
  colorCustomOn: boolean
}

// 한국이 아닌 국가의 시가총액 범위를 지금 계정에서 읽는다 — 화면과 같은 순서(계정 저장값 → 기본값 → 그 국가의 처음 값).
function useOtherMarketTiers(profile: DefaultModeProfile): Record<string, unknown> | null {
  const { data: account, isLoaded } = useCustomPreferences()
  const defaults = useDefaultPreferences()
  if (!isLoaded || !defaults.isFetched) return null
  const values: Record<string, unknown> = {}
  for (const { market, unit } of OTHER_TIER_MARKETS) {
    for (const item of TIER_ITEMS) {
      const key = `${market}.${profile}.${item}`
      const saved = readSavedSetting(key, account)
      const initial = item === 'tierRangeMinValue' ? SNAPSHOT_MARKET_VALUE_DEFAULT_MIN[unit] : null
      values[`${market}.${item}`] = saved.found ? saved.value : profileDefaultForSettingKey(defaults.data, key, initial).value
    }
  }
  return values
}

function ProfileReader({
  profile,
  onSnapshot,
}: {
  profile: DefaultModeProfile
  onSnapshot: (profile: DefaultModeProfile, snapshot: ProfileSnapshot | null) => void
}) {
  const settings = useKoreaSettings(profile === 'marketry'
    ? { readOnlyTelegramSnapshot: true }
    : profile === 'exchange'
      ? { defaultTaxonomy: 'KRX', taxonomyStorageKey: 'admin.defaultExchangeMode' }
      : { defaultTaxonomy: 'MINE', taxonomyStorageKey: 'admin.defaultMineMode' })
  const otherTiers = useOtherMarketTiers(profile)

  useEffect(() => {
    if (settings.isError) {
      onSnapshot(profile, null)
      return
    }
    if (settings.isLoading || !settings.isHeatmapSuccess || !settings.isMarketValueTierRangeReady || !otherTiers) return
    onSnapshot(profile, {
      values: { preferences: { ...settings.telegramImageValues.preferences, ...otherTiers, colorCustomOn: settings.settingsModalProps.colorCustomOn }, excludedSectors: [] },
      tierRangeMinIndex: settings.settingsModalProps.tierRangeMinIndex,
      tierRangeMaxIndex: settings.settingsModalProps.tierRangeMaxIndex,
      avgChangeRateUseSimple: settings.avgChangeRateUseSimple,
      colorCustomOn: settings.settingsModalProps.colorCustomOn,
    })
  }, [profile, settings, otherTiers, onSnapshot])

  return null
}

function profilePayload(snapshot: ProfileSnapshot, profile: DefaultModeProfile) {
  const preferences = snapshot.values.preferences
  const result: Record<string, unknown> = {
    tierRangeMinIndex: snapshot.tierRangeMinIndex,
    tierRangeMaxIndex: snapshot.tierRangeMaxIndex,
    tierRangeMinValue: preferences['tierRangeMinValue'],
    tierRangeMaxValue: preferences['tierRangeMaxValue'],
    avgChangeRateUseSimple: snapshot.avgChangeRateUseSimple,
    colorCustomOn: snapshot.colorCustomOn,
  }
  for (const [key, value] of Object.entries(preferences)) {
    if (key !== 'tierRangeMinValue' && key !== 'tierRangeMaxValue') {
      const setting = key
      if (setting === 'activeDepthMetric' && Array.isArray(value)) {
        result[setting] = value[0] === 0 && value[1] === 1
          ? 'simpleAvgChangeRate'
          : ['weightedAvgChangeRate', 'simpleAvgChangeRate', 'upDownCount', 'marketValue'][Number(value[0])] ?? 'simpleAvgChangeRate'
      } else {
        result[setting] = value
      }
    }
  }
  // 제외 그룹의 기본값은 "없음"이다. 빈 목록을 보내지 않으면 텔레그램 지도가 분류의 제외 표시를 대신 쓴다. 내 기준은 자기 분류에 둔다.
  if (profile === 'marketry') result.excludedSectorKeys = []
  else if (profile === 'exchange') result.excludedSectorNames = []
  // MARKETRY·거래소의 강조 색상은 고정이고, 내 기준만 불러온 색을 기본값으로 둔다.
  if (profile !== 'mine') result.strongIndustryColor = settingDefaultsFor(true, profile).strongIndustryColor
  return result
}

// 설정값 칸 — 저장된 기본값, 없으면 화면이 쓰는 값(내 기준은 MARKETRY 기본값 → 코드 값). fallback은 내 기준의 MARKETRY 기본값이다.
function savedView(profileSettings: Record<string, unknown> | undefined, profile: DefaultModeProfile, tiers: MarketValueTierItem[], fallback?: Record<string, unknown>) {
  const codeDefaults = settingDefaultsFor(true, profile)
  const baseMin = tiers.length ? Math.max(0, tiers.length - 3) : 0
  const baseRange = codeDefaults.tierRange === 'all'
    ? { min: 0, max: null }
    : codeDefaults.tierRange === 'topTwoTiers'
      ? { min: Math.max(0, tiers.length - 2), max: null }
      : codeDefaults.tierRange === 'excludeDefaultTiers'
        ? (() => {
            const included = tiers.map((tier, index) => ({ tier, index })).filter(({ tier }) => !defaultExcludedTierLabels(tiers).has(tier.label))
            return { min: included[0]?.index ?? 0, max: included.at(-1)?.index ?? null }
          })()
        : { min: baseMin, max: null }
  const defaultMin = tiers[baseRange.min]?.thresholdValue ?? 0
  const defaultMax = baseRange.max === null ? null : tiers[baseRange.max + 1]?.thresholdValue ?? null
  const preferences: Record<string, unknown> = {
    tierRangeMinValue: defaultMin,
    tierRangeMaxValue: defaultMax,
    sectorFilterEnabled: codeDefaults.sectorFilterEnabled,
    sectorLevelEnabled: codeDefaults.sectorLevelEnabled,
    selectedMaxDepth: codeDefaults.maxDepth,
    activeDepthMetric: codeDefaults.depthMetric,
    depthMetricEnabled: true,
    depthMetricMinIndex: codeDefaults.depthMetricMinIndex,
    depthMetricMaxIndex: codeDefaults.depthMetricMaxIndex,
    boxSizeMarketCapRatio: codeDefaults.boxSizeMarketCapRatio,
    stockLabelModeIndex: codeDefaults.stockLabelModeIndex,
    stockLabelEnabled: codeDefaults.stockLabelModeIndex !== 0,
    decimalPlacesIndex: codeDefaults.decimalPlacesIndex,
    strongIndustryColor: codeDefaults.strongIndustryColor,
    topPickDepth: codeDefaults.topPickDepth,
    topPickCount: codeDefaults.topPickCount,
    topPickEnabled: codeDefaults.topPickEnabled && codeDefaults.topPickCount !== 0,
    colorCustomOn: false,
  }
  for (const { market, unit } of OTHER_TIER_MARKETS) {
    preferences[`${market}.tierRangeMinValue`] = SNAPSHOT_MARKET_VALUE_DEFAULT_MIN[unit]
    preferences[`${market}.tierRangeMaxValue`] = null
  }
  const own = (key: string) => profile === 'mine' && (key === 'strongIndustryColor' || key === 'colorCustomOn')
  for (const source of [fallback, profileSettings]) {
    for (const [key, value] of Object.entries(source ?? {})) {
      if (key === 'excludedSectorKeys' || key === 'excludedSectorNames') continue
      // 지도 태그는 태그 칸이 따로 보여 주고, 저장할 때 현재 태그를 명시해 넣는다.
      if (key.endsWith('.sectorTags')) continue
      if (key === 'strongIndustryColor' && profile !== 'mine') continue
      if (source === fallback && own(key)) continue
      preferences[key] = value
    }
  }
  return { preferences, excludedSectors: [] }
}

export default function AdminDefaultPage() {
  const { data: session, isLoading } = useSession()
  const isAdmin = isAdminSession(session)
  const { isNativeFullscreen, handleToggleNativeFullscreen } = useNativeFullscreen()
  const [isShareOpen, setIsShareOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useLocalPersistedState('settingsPanel.open', true)
  const { isOnLeft: isSettingsOnLeft, toggleSide: toggleSettingsSide } = useSettingsPanelSide()
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copying' | 'copied' | 'error'>('idle')
  const screenshotRef = useRef<HTMLDivElement>(null)
  const handleCopy = async (previewSrc?: string | null) => {
    if (!previewSrc && !screenshotRef.current) return
    setCopyStatus('copying')
    try {
      if (previewSrc) await copyDataUrlToClipboard(previewSrc)
      else if (screenshotRef.current) await screenshotElementToClipboard(screenshotRef.current)
      setCopyStatus('copied')
    } catch { setCopyStatus('error') }
    finally { setTimeout(() => setCopyStatus('idle'), 2000) }
  }
  const copyLabel = copyStatus === 'copying' ? 'Copying' : copyStatus === 'copied' ? 'Copied' : copyStatus === 'error' ? 'Failed' : 'Copy'
  const { data: tiers = [] } = useMarketValueTiers()
  const queryClient = useQueryClient()
  const [snapshots, setSnapshots] = useState<Record<DefaultModeProfile, ProfileSnapshot | null>>({ marketry: null, exchange: null, mine: null })
  const [commonCurrent, setCommonCurrent] = useState<CommonDefaultValues | null>(null)
  const [loadVersions, setLoadVersions] = useState<Record<DefaultModeProfile, number>>({ marketry: 0, exchange: 0, mine: 0 })
  const [loadStates, setLoadStates] = useState<Record<DefaultProfile, LoadState>>({ marketry: 'idle', exchange: 'idle', mine: 'idle', common: 'idle' })
  const [savedSnapshots, setSavedSnapshots] = useState<Record<DefaultProfile, string | null>>({ marketry: null, exchange: null, mine: null, common: null })
  const account = useCustomPreferences()
  const publicDefaults = useDefaultPreferences(isAdmin)
  const updateSnapshot = useCallback((profile: DefaultModeProfile, snapshot: ProfileSnapshot | null) => {
    setSnapshots(previous => {
      if (JSON.stringify(previous[profile]) === JSON.stringify(snapshot)) return previous
      return { ...previous, [profile]: snapshot }
    })
    const nextState = snapshot ? 'ready' : 'error'
    setLoadStates(previous => previous[profile] === nextState ? previous : { ...previous, [profile]: nextState })
  }, [])
  const defaults = useQuery({
    queryKey: ['admin-default-preferences'],
    queryFn: ({ signal }) => getAdminDefaults(signal),
    enabled: isAdmin,
    retry: false,
  })
  // 지도 태그 칸 — 설정값은 이 MODE의 기본값, 현재값은 불러오기 뒤 계정 태그(없으면 공개 기본값)다.
  // 저장할 때는 지금 계정의 태그를 그대로 이 MODE의 기본값에 넣는다.
  const marketryTags = useDefaultTagRows('marketry', defaults.data?.marketry, loadStates.marketry === 'ready')
  const exchangeTags = useDefaultTagRows('exchange', defaults.data?.exchange, loadStates.exchange === 'ready')
  const save = useMutation({
    mutationFn: ({ value }: { value: DefaultProfiles; profile: DefaultProfile; snapshot: string }) => saveAdminDefaults(value),
    onSuccess: (result, variables) => {
      queryClient.setQueryData(['admin-default-preferences'], result)
      queryClient.setQueryData(['default-preferences'], result)
      setSavedSnapshots(previous => ({ ...previous, [variables.profile]: variables.snapshot }))
      void appAlert('기본값을 저장했습니다.', { title: '저장 완료' })
    },
    onError: () => void appAlert('기본값을 저장하지 못했습니다.', { title: '저장 실패' }),
  })
  // 공통 설정의 설정값 칸 — 저장된 공통 기본값, 없으면 코드의 처음 값.
  const savedCommon: CommonDefaultValues = { ...COMMON_CODE_DEFAULTS, ...(defaults.data?.common as Partial<CommonDefaultValues> | undefined) }
  // 공통 설정은 화면이 쓰는 순서(계정 저장값 → 공통 기본값 → 처음 값)대로 지금 계정 값을 읽는다.
  const readCommon = (): CommonDefaultValues | null => {
    if (!account.isLoaded || !publicDefaults.isFetched) return null
    const value = <T,>(key: string, initial: T): T => {
      const saved = readSavedSetting(key, account.data)
      return saved.found ? saved.value as T : profileDefaultForSettingKey(publicDefaults.data, key, initial).value
    }
    return { stockPopupOnHover: value(STOCK_POPUP_ON_HOVER_KEY, COMMON_CODE_DEFAULTS.stockPopupOnHover), stockChartTrigger: value(STOCK_CHART_TRIGGER_KEY, COMMON_CODE_DEFAULTS.stockChartTrigger) }
  }
  const handleLoad = (profile: DefaultProfile) => {
    setSavedSnapshots(previous => ({ ...previous, [profile]: null }))
    if (profile === 'common') {
      const current = readCommon()
      setCommonCurrent(current)
      setLoadStates(previous => ({ ...previous, common: current ? 'ready' : 'error' }))
      return
    }
    setSnapshots(previous => ({ ...previous, [profile]: null }))
    setLoadStates(previous => ({ ...previous, [profile]: 'loading' }))
    setLoadVersions(previous => ({ ...previous, [profile]: previous[profile] + 1 }))
  }
  const handleSave = async (profile: DefaultProfile) => {
    if (!defaults.data || save.isPending) return
    const label = profile === 'common' ? '공통 설정' : PROFILE_LABELS[profile]
    if (profile === 'common') {
      if (!commonCurrent) return
      if (!await appConfirm(`[${label}] 설정을 기본값으로 저장하시겠습니까?`, { title: '기본값 저장' })) return
      save.mutate({ value: { ...defaults.data, common: { ...commonCurrent } }, profile, snapshot: JSON.stringify(commonCurrent) })
      return
    }
    const snapshot = snapshots[profile]
    if (!snapshot) return
    if (!await appConfirm(`[${label}] 설정을 기본값으로 저장하시겠습니까?`, { title: '기본값 저장' })) return
    const payload = profilePayload(snapshot, profile)
    // 저장할 때 화면에 없는 값(지도 태그)은 남겨 둔다 — 태그 칸이 없어도 저장으로 지워지지 않게.
    // 지도 태그는 나라별로 지금 계정의 태그(없으면 공개 기본값)를 그 MODE의 기본값에 넣는다. 내 기준은 자기 분류에 붙인다.
    const tags = profile === 'marketry' ? marketryTags.currentByMarket : profile === 'exchange' ? exchangeTags.currentByMarket : null
    if (tags) for (const market of TAG_MARKETS) payload[`${market}.sectorTags`] = tags[market]
    // 태그를 아직 조회하지 못했을 때는 이 MODE에 저장돼 있던 태그만 남기고, 화면에 없는 옛 항목은 지운다.
    const previousTags = Object.fromEntries(Object.entries(defaults.data?.[profile] ?? {}).filter(([key]) => key.endsWith('.sectorTags')))
    const next: DefaultProfiles = {
      ...defaults.data,
      [profile]: { ...previousTags, ...payload },
    }
    save.mutate({ value: next, profile, snapshot: JSON.stringify(snapshot) })
  }
  const isSavedNow = (profile: DefaultProfile) => savedSnapshots[profile] !== null && savedSnapshots[profile] === JSON.stringify(profile === 'common' ? commonCurrent : snapshots[profile])

  return <div className="flex h-screen select-none flex-col overflow-hidden bg-ui-background">
    <NavBar />
    <NavSubBar actions={<NavBarPageActions isNativeFullscreen={isNativeFullscreen} onToggleFullscreen={handleToggleNativeFullscreen} onToggleSettings={() => setIsSettingsOpen(previous => !previous)} isSettingsOpen={isSettingsOpen} onOpenShare={() => setIsShareOpen(true)} isScreenshotOpen={isShareOpen} />} />
    <div className="flex min-h-0 flex-1">
      <div className="main-settings-row relative z-10 flex min-h-0 min-w-0 flex-1 overflow-hidden bg-ui-background text-ui-white">
        <div ref={screenshotRef} data-main-area className="relative mt-[4px] flex min-h-0 min-w-0 flex-1 flex-col bg-ui-background text-ui-white">
          {isLoading ? <p role="status" className="m-auto text-base text-ui-text">관리자 권한을 확인하는 중입니다.</p> : !isAdmin ? <p className="m-auto text-center text-base text-ui-text">관리자 전용 페이지입니다.</p> : <>
            <Toolbar><ToolbarModeText page="ADMIN" label="DEFAULT" showChevron menu={adminMenu('DEFAULT')} /></Toolbar>
            <PageMainFrame borderless fixHeading className="p-0" heading={defaults.isError ? undefined : <div className="mx-auto w-full max-w-4xl"><InfoPageHeading flushBottom title="기본값" actions={<>{/* MODE 1~3 바로 가기. 머리(제목·설명·구분선)를 고정해 스크롤해도 버튼이 남는다(2026-12-13 사용자 결정, 배너 머리 버튼 모양). */}{MODE_PROFILES.map((profile, index) => <button key={profile} type="button" onClick={() => document.getElementById(`default-mode-${index + 1}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className={`settings-choice-hover ${SETTINGS_ACTION_CLASS} px-2`}>MODE {index + 1}</button>)}</>} summary="관리자의 설정을 불러와 저장하면 유저의 기본값이 됩니다." /></div>}>
              {defaults.isError ? <MainAreaLoading><Spinner errorMessage="데이터를 불러오지 못했습니다." onRetry={() => void defaults.refetch()} /></MainAreaLoading> : <article aria-label="기본값" className="mx-auto min-h-full w-full max-w-4xl space-y-5 [&>section:first-child]:scroll-mt-7">
                {/* MODE 1은 첫 칸 위 여백(pt-7)만큼 남겨 맨 위에서 멈춘다. 공통 16px이면 맨 위에서 눌러도 12px 내려갔다. MODE 2·3은 앞 칸 구분선이 보이지 않게 공통 16px 그대로 둔다. */}
                {/* 머리의 MODE 1~3 버튼이 이 자리로 바로 내려간다(2026-12-13 사용자 요청, 배너 페이지 머리 버튼 모양). */}
                {MODE_PROFILES.map((profile, index) => <TelegramImageSettings key={profile} id={`default-mode-${index + 1}`} number={String(index + 1)} title={`MODE ${index + 1}`} profileLabel={PROFILE_LABELS[profile]} sources={profile === 'exchange' ? EXCHANGE_SOURCES : undefined} tagRows={profile === 'marketry' ? marketryTags.rows : profile === 'exchange' ? exchangeTags.rows : undefined} saved={savedView(defaults.data?.[profile], profile, tiers, profile === 'mine' ? defaults.data?.marketry : undefined)} current={snapshots[profile]?.values ?? null} loadState={loadStates[profile]} isSaved={isSavedNow(profile)} onLoad={() => handleLoad(profile)} onSave={() => void handleSave(profile)} />)}
                <CommonDefaultSettings number="4" saved={savedCommon} current={commonCurrent} loadState={loadStates.common} isSaved={isSavedNow('common')} onLoad={() => handleLoad('common')} onSave={() => void handleSave('common')} />
              </article>}
            </PageMainFrame>
          </>}
          <DisclaimerFooter />
        </div>
        {isAdmin && <div className={`flex shrink-0 pt-[4px] ${isSettingsOnLeft ? 'order-first' : ''}`}>
          <SettingsPanel pageLabel="Default" showPreferenceActions={false} isOpen={isSettingsOpen} onOpenChange={setIsSettingsOpen} isOnLeft={isSettingsOnLeft} onToggleSide={toggleSettingsSide} sectionOrder={['adminManage']} sectionLabelOverrides={{ adminManage: '기본값' }}>
            <SettingsPanelGroup section="adminManage"><div className="settings-plain-content"><div className="settings-ops-item flex h-[180px] items-center justify-center text-center text-sm text-ui-muted">기본값은 메인 영역에서 설정합니다.</div></div></SettingsPanelGroup>
          </SettingsPanel>
        </div>}
      </div>
    </div>
    {isAdmin && MODE_PROFILES.map(profile => loadVersions[profile] > 0 && <ProfileReader key={`${profile}-${loadVersions[profile]}`} profile={profile} onSnapshot={updateSnapshot} />)}
    {isShareOpen && <ScreenshotModal onClose={() => setIsShareOpen(false)} onCopy={handleCopy} copyLabel={copyLabel} isCopying={copyStatus === 'copying'} screenshotTarget={screenshotRef.current} />}
  </div>
}
