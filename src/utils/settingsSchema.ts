// 서버에 저장되는 사용자 설정(user_preference)의 버전 관리.
//
// 설정은 `키: 값` 모양의 JSON으로 저장되고(usePageSetting), 저장값에 `settings.version`을 함께 둔다. 나중에 키 이름을 바꾸거나
// 항목을 없애도, 이미 저장된 사용자 값을 로그인할 때 새 모양으로 옮길 수 있게 하려는 것이다.
//
// 키를 바꾸는 방법:
//   1. SETTINGS_SCHEMA_VERSION을 1 올린다.
//   2. MIGRATIONS에 이전 버전 번호를 키로 하는 함수를 추가한다 — MIGRATIONS[1]은 "버전 1 → 2"로 옮기는 규칙이고,
//      저장된 설정 객체를 받아 새 모양의 객체를 돌려준다(예: 이름을 바꾼 키의 값을 새 키로 복사하고 옛 키를 지운다).
// 버전이 없는 저장값은 0으로 본다. 현재 버전보다 높은 값(더 새로운 화면에서 저장한 것)은 건드리지 않는다.

export const SETTINGS_VERSION_KEY = 'settings.version'
export const SETTINGS_SCHEMA_VERSION = 8

export type SettingsProfile = 'exchange' | 'marketry' | 'mine'
export const SETTINGS_PROFILES: SettingsProfile[] = ['exchange', 'marketry', 'mine']

// 저장 이름 규칙(2026-12-07): 시장.모드.항목 — 예) korea.mine.boxSizeMarketCapRatio, japan.marketry.topPickCount.
// 시장은 korea·japan·usa·taiwan, 모드는 exchange(거래소)·marketry·mine(내 기준)이다. 네 시장이 같이 쓰는 값만 shared.모드.항목이다.
// 코드 안의 항목 이름(설정창 항목이 적어 둔 'heatmap.…')은 그대로 두고, 저장할 때 이 규칙으로 바꾼다.
// 옛 이름(heatmap.profile.…, japan.map.…, groupPage.…, treemap.…)은 MIGRATIONS[5]와 브라우저 저장값 옮기기(storageKeys.ts)가 옮긴다.
export type SettingMarket = 'korea' | 'japan' | 'usa' | 'taiwan'

// 항목 이름만 남긴다: 'heatmap.' 앞머리를 뗀다.
export function settingItemName(item: string): string {
  return item.startsWith('heatmap.') ? item.slice('heatmap.'.length) : item
}

// 옛 저장값에만 남은 그래프 항목 이름. 옛 값을 옮길 때만 쓴다.
const LEGACY_GRAPH_ITEMS: Readonly<Record<string, string>> = { 'groupPage.graphMode': 'graphMode', 'groupPage.depth': 'graphDepth', groupDepth: 'graphDepth' }
const legacyItemName = (item: string): string => LEGACY_GRAPH_ITEMS[item] ?? item

// 내 기준의 등락률 색상 켜기·강조 색상은 한국·일본·미국이 같은 값을 쓴다(2026-11-19).
const SHARED_MINE_ITEMS = new Set(['colorCustomOn', 'strongIndustryColor'])

export function marketSettingKey(market: SettingMarket, profile: SettingsProfile, item: string): string {
  const name = settingItemName(item)
  if (profile === 'mine' && SHARED_MINE_ITEMS.has(name)) return `shared.mine.${name}`
  return `${market}.${profile}.${name}`
}

// 한국 화면의 저장 이름.
export function profileSettingKey(profile: SettingsProfile, key: string): string {
  return marketSettingKey('korea', profile, key)
}

// 설정창 항목이 적어 둔 이름 → 내 기준 색상의 실제 저장 이름(네 시장 공통).
export const MINE_COLOR_SETTING_KEYS: Readonly<Record<string, string>> = {
  'heatmap.colorCustomOn': profileSettingKey('mine', 'heatmap.colorCustomOn'),
  'heatmap.strongIndustryColor': profileSettingKey('mine', 'heatmap.strongIndustryColor'),
}

// 나라와 상관없이 뜻이 같은 화면 설정. 모드(거래소·MARKETRY·내 기준)마다 값 하나를 네 나라가 같이 쓴다(2026-12-11 사용자 결정).
// 시가총액 범위(돈 단위가 다름), 제외 그룹·태그(그룹이 다름)는 나라마다 따로 둔다.
// 항목 → 한국이 쓰던 옛 이름. 공통 값이 아직 없으면 한국의 옛 저장값을 처음 값으로 쓴다.
const SHARED_ITEMS: Readonly<Record<string, string>> = {
  maxDepth: 'selectedMaxDepth',
  decimalPlaces: 'decimalPlacesIndex',
  ...Object.fromEntries([
    'sectorLevelEnabled', 'depthMetricEnabled', 'activeDepthMetric', 'depthMetricMinIndex', 'depthMetricMaxIndex',
    'boxSizeMarketCapRatio', 'stockLabelEnabled', 'stockLabelModeIndex', 'topPickEnabled', 'topPickDepth', 'topPickCount',
    'graphMode', 'graphDepth', 'avgChangeRateUseSimple', 'colorCustomOn', 'strongIndustryColor',
  ].map(name => [name, name])),
}
const SHARED_ITEM_OF: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(SHARED_ITEMS).map(([item, koreaName]) => [koreaName, item]))
const PROFILE_KEY = /^(korea|japan|usa|taiwan|shared)\.(exchange|marketry|mine)\.(.+)$/

// 화면이 쓰는 이름(시장.모드.항목) → 실제로 저장하는 이름. 나라 공통 항목은 shared.모드.항목이다.
export function storedSettingKey(key: string): string {
  const match = PROFILE_KEY.exec(key)
  if (!match || match[1] === 'shared') return key
  const item = SHARED_ITEM_OF[match[3]] ?? (Object.hasOwn(SHARED_ITEMS, match[3]) ? match[3] : null)
  return item === null ? key : `shared.${match[2]}.${item}`
}

// 내 기준 등락률 색상 구간의 저장 이름. 저장한 적이 없으면 예전 자리(/settings/scale)에 저장한 구간을 쓴다.
export const COLOR_SCALE_SETTING_KEY = 'shared.mine.colorScale'

// 나라·모드와 상관없이 하나인 값(공통 설정 탭의 종목 정보·종목 차트). 바꾸는 즉시 계정에 저장한다.
export const STOCK_CHART_TRIGGER_KEY = 'common.stockChartTrigger'
export const STOCK_POPUP_ON_HOVER_KEY = 'common.stockPopupOnHover'

// CALENDAR에 적을 분류 단계. 네 국가가 같은 값을 쓴다(2026-12-30). 분류가 MARKETRY뿐이라 바꾸는 즉시 계정에 저장한다.
// TREND도 이 값을 같이 쓴다(2026-12-30 사용자 결정).
export const CALENDAR_DEPTH_KEY = 'shared.marketry.calendarDepth'

// 분류에 딸린 값(태그, 제외 그룹). 어느 모드든 누르는 즉시 저장한다.
const GROUP_ITEMS = new Set(['sectorTags', 'excludedSectorKeys', 'excludedSectorIds', 'excludedSectorNames', 'excludedSectorKeysMigrated'])

// 지도 태그를 기본값에서 찾을 나라. 업종 이름표와 태그 번호가 나라마다 달라 나라별로 따로 둔다.
const TAG_MARKETS = new Set(['korea', 'japan', 'taiwan', 'usa'])

// 회원의 설정은 모두 계정에 저장한다(2026-12-11 사용자 결정). 다른 것은 저장하는 때뿐이다.
// - now: 바꾸는 즉시(거래소·MARKETRY의 값, 태그·제외 그룹, 종목 정보·종목 차트)
// - onSave: 저장 버튼을 누를 때(내 기준의 화면 설정)
export function settingSaveTiming(key: string): 'now' | 'onSave' {
  if (key === STOCK_CHART_TRIGGER_KEY || key === STOCK_POPUP_ON_HOVER_KEY) return 'now'
  const match = PROFILE_KEY.exec(key)
  return match && (GROUP_ITEMS.has(match[3]) || match[2] !== 'mine') ? 'now' : 'onSave'
}

// 공통 설정의 "초기화"가 지우는 값인지 — 그 모드의 화면 설정. 태그와 제외 그룹(켜기·끄기 포함)은 남긴다.
// 초기화는 태그만 남기고 제외 그룹·그룹 제외 스위치까지 지워 MARKETRY 기본값으로 돌린다(2026-12-19 사용자 결정).
// 제외 그룹 옮김 표시(excludedSectorKeysMigrated)를 지우면 옛 자리의 제외 그룹을 다시 옮겨 와 되살아나므로 남긴다.
const KEPT_ON_RESET = new Set(['sectorTags', 'excludedSectorKeysMigrated'])
export function isResettableSetting(key: string, profile: SettingsProfile): boolean {
  const match = PROFILE_KEY.exec(key)
  return match !== null && match[2] === profile && !KEPT_ON_RESET.has(match[3])
}

// 계정 설정에서 저장한 값을 찾는다. account가 undefined면 아직 못 받은 것이다.
const DEPTH_METRICS: readonly unknown[] = ['weightedAvgChangeRate', 'simpleAvgChangeRate', 'upDownCount', 'marketValue']
export function readSavedSetting(key: string, account: Readonly<Record<string, unknown>> | undefined): { found: boolean; value: unknown } {
  const stored = storedSettingKey(key)
  if (account === undefined || !Object.hasOwn(account, stored)) return { found: false, value: undefined }
  const value = account[stored]
  // 한국의 옛 업종 지표 값(배열·null 등)은 다른 나라 화면이 모르는 모양이라 쓰지 않는다.
  if (stored.endsWith('.activeDepthMetric') && !key.startsWith('korea.') && !DEPTH_METRICS.includes(value)) return { found: false, value: undefined }
  return { found: true, value }
}

// 관리 기본값(default_preference)에서 찾을 자리. 기본값은 국가가 아니라 MODE마다 하나다(2026-12-11 사용자 결정).
// - 네 국가가 같이 쓰는 항목은 어느 국가에서 찾아도 같은 자리다.
// - 국가별로 따로 두는 시가총액 범위는 한국이 앞머리 없는 이름(tierRangeMinValue), 다른 국가는 "국가.tierRangeMinValue"다(2026-12-12).
// - 내 기준은 자기 기본값(mine)을 먼저 찾고, 없으면 MARKETRY 기본값을 따른다. 색상은 MARKETRY를 따르지 않는다.
// - 종목 정보·종목 차트 여는 방식은 MODE와 상관없는 공통 기본값(common)이다. 그룹 제외는 기본값이 없다.
export type DefaultProfileName = 'exchange' | 'marketry' | 'mine' | 'common'
const OWN_DEFAULT_IN_MINE = new Set(['strongIndustryColor', 'colorCustomOn'])
const MARKET_TIER_ITEMS = new Set(['tierRangeMinValue', 'tierRangeMaxValue'])
export const COMMON_DEFAULT_ITEMS: Readonly<Record<string, string>> = {
  [STOCK_CHART_TRIGGER_KEY]: 'stockChartTrigger',
  [STOCK_POPUP_ON_HOVER_KEY]: 'stockPopupOnHover',
}
export function profileFromSettingKey(key: string): { profile: DefaultProfileName; key: string; fallback?: 'marketry' } | null {
  if (Object.hasOwn(COMMON_DEFAULT_ITEMS, key)) return { profile: 'common', key: COMMON_DEFAULT_ITEMS[key] }
  const match = PROFILE_KEY.exec(key)
  if (!match) return null
  // 지도 태그는 나라별로 따로 두고(MARKETRY·거래소만) 기본값 이름은 "나라.sectorTags"다.
  // 예) korea.marketry.sectorTags → marketry의 korea.sectorTags, japan.exchange.sectorTags → exchange의 japan.sectorTags.
  if (match[3] === 'sectorTags' && match[2] !== 'mine' && TAG_MARKETS.has(match[1])) {
    return { profile: match[2] === 'exchange' ? 'exchange' : 'marketry', key: `${match[1]}.sectorTags` }
  }
  if (GROUP_ITEMS.has(match[3])) return null
  const stored = PROFILE_KEY.exec(storedSettingKey(key))
  const sharedName = stored && stored[1] === 'shared' ? SHARED_ITEMS[stored[3]] ?? null : null
  const item = sharedName ?? (match[1] === 'korea' ? match[3] : MARKET_TIER_ITEMS.has(match[3]) ? `${match[1]}.${match[3]}` : null)
  if (item === null) return null
  if (match[2] === 'mine') return OWN_DEFAULT_IN_MINE.has(match[3]) ? { profile: 'mine', key: item } : { profile: 'mine', key: item, fallback: 'marketry' }
  return { profile: match[2] === 'exchange' ? 'exchange' : 'marketry', key: item }
}

// 옛 저장 이름 → 지금 이름. null이면 더는 쓰지 않는 값이라 지운다. 지금 이름이거나 모르는 이름은 그대로 돌려준다.
export function renameSettingKey(key: string): string | null {
  let match = /^heatmap\.profile\.(exchange|marketry|mine)\.(japan|usa)\.map\.(.+)$/.exec(key)
  if (match) return marketSettingKey(match[2] as SettingMarket, match[1] as SettingsProfile, legacyItemName(match[3]))
  match = /^heatmap\.profile\.(exchange|marketry|mine)\.(.+)$/.exec(key)
  if (match) return marketSettingKey('korea', match[1] as SettingsProfile, legacyItemName(match[2]))
  match = /^(japan|usa)\.map\.(.+)$/.exec(key)
  if (match) return marketSettingKey(match[1] as SettingMarket, 'mine', legacyItemName(match[2]))
  // 한국의 처음 Mode. 저장하는 곳이 없어졌고 남은 값도 없다(2026-12-23 운영 DB 복사본에서 확인). 지금 Mode 선택은 mode.selection이다.
  if (key === 'korea.isCustom') return null
  // 프로필로 나누기 전의 옛 값(MIGRATIONS 1~4가 이미 옮겼다)과 옛 이름 treemap·marketMap
  if (/^(heatmap|groupPage|treemap|marketMap)\./.test(key)) return null
  return key
}

export function profileDefaultForSettingKey<T>(
  profiles: Record<string, Record<string, unknown> | undefined> | undefined,
  key: string,
  fallback: T,
): { found: boolean; value: T } {
  const scoped = profileFromSettingKey(key)
  if (!scoped) return { found: false, value: fallback }
  for (const name of [scoped.profile, scoped.fallback]) {
    const settings = name ? profiles?.[name] : undefined
    if (settings && Object.hasOwn(settings, scoped.key)) return { found: true, value: settings[scoped.key] as T }
  }
  return { found: false, value: fallback }
}

type Preferences = Record<string, unknown>

const PROFILED_SETTING_KEYS = [
  'heatmap.avgChangeRateUseSimple',
  'heatmap.boxSizeMarketCapRatio',
  'heatmap.strongIndustryColor',
  'heatmap.sectorFilterEnabled',
  'heatmap.sectorLevelEnabled',
  'heatmap.selectedMaxDepth',
  'heatmap.activeDepthMetric',
  'heatmap.depthMetricEnabled',
  'heatmap.depthMetricMinIndex',
  'heatmap.depthMetricMaxIndex',
  'heatmap.topPickDepth',
  'heatmap.topPickCount',
  'heatmap.topPickEnabled',
  'heatmap.stockLabelModeIndex',
  'heatmap.stockLabelEnabled',
  'heatmap.decimalPlacesIndex',
  'heatmap.colorCustomOn',
]

// 그래프 페이지의 비교 그래프 켜기와 업종 단계도 분류별로 따로 저장한다(2026-11-11). 기존 공통 값은 세 분류의 처음 값으로 복사한다.
const GRAPH_PROFILED_SETTING_KEYS = ['groupPage.graphMode', 'groupPage.depth']

// 일본·미국 그래프 설정의 옛 이름(모드 구분 없음). 2026-12-09부터 시장.모드.항목으로 모드마다 따로 저장한다.
const SNAPSHOT_GRAPH_SETTING_NAMES = ['graphMode', 'graphDepth', 'avgChangeRateUseSimple']

// 이 브라우저에 저장했던 설정을 계정 설정에 합친다(2026-12-11). browser는 저장 이름 → 값(browserSettings.ts)이다.
// 옮기기 전 화면이 읽던 순서를 그대로 따른다: 이 브라우저의 값 → 계정의 값 → 한국의 옛 값. 태그·제외 그룹은 계정 값이 먼저다.
function mergeBrowserSettings(preferences: Preferences, browser: Preferences): Preferences {
  const next = { ...preferences }
  const legacy: Preferences = {}
  // 거래소·MARKETRY의 화면 설정은 이 브라우저 값만 쓰고 있었다. 계정에 남은 옛 값이 되살아나지 않게 먼저 지운다.
  for (const key of Object.keys(preferences)) {
    const match = PROFILE_KEY.exec(key)
    if (match && match[2] !== 'mine' && !GROUP_ITEMS.has(match[3])) delete next[key]
  }
  for (const [key, value] of Object.entries(browser)) {
    const match = PROFILE_KEY.exec(key)
    const isGroupItem = match !== null && GROUP_ITEMS.has(match[3])
    const stored = storedSettingKey(key)
    if (isGroupItem) {
      if (!Object.hasOwn(next, key)) next[key] = value
    } else if (stored === key) next[key] = value
    else if (key.startsWith('korea.') && match?.[2] !== 'mine') legacy[stored] = value
  }
  for (const [key, value] of Object.entries(preferences)) {
    const stored = storedSettingKey(key)
    if (stored === key) continue
    // 나라마다 따로 저장하던 옛 이름은 한국 값만 공통 값의 처음 값으로 쓰고 지운다.
    if (key.startsWith('korea.mine.')) legacy[stored] = value
    delete next[key]
  }
  for (const [key, value] of Object.entries(legacy)) if (!Object.hasOwn(next, key)) next[key] = value
  return next
}

const MIGRATIONS: Record<number, (preferences: Preferences, browser: Preferences) => Preferences> = {
  7: mergeBrowserSettings,
  // 일본·미국 그래프 설정을 내 기준 값으로 옮긴다(2026-12-09). 옛 이름 값은 지우지 않는다 — 앞 버전 화면으로 되돌려도 그대로 읽힌다.
  // MARKETRY 값은 이 브라우저에 따로 저장되므로 옮기지 않고 기본값에서 시작한다.
  6: preferences => {
    const next = { ...preferences }
    for (const market of ['japan', 'usa'] as const) {
      for (const name of SNAPSHOT_GRAPH_SETTING_NAMES) {
        const legacy = `${market}.graph.${name}`
        const target = marketSettingKey(market, 'mine', name)
        if (Object.hasOwn(preferences, legacy) && !Object.hasOwn(next, target)) next[target] = preferences[legacy]
      }
    }
    return next
  },
  // 저장 이름을 시장.모드.항목으로 바꾼다(2026-12-07). 같은 새 이름이 이미 있으면 그 값을 남긴다.
  5: preferences => {
    const next: Preferences = {}
    // 이미 지금 이름인 값을 먼저 넣고, 옛 이름은 그 자리가 비어 있을 때만 옮긴다.
    for (const [key, value] of Object.entries(preferences)) {
      if (renameSettingKey(key) === key) next[key] = value
    }
    for (const [key, value] of Object.entries(preferences)) {
      const target = renameSettingKey(key)
      if (target !== null && target !== key && !Object.hasOwn(next, target)) next[target] = value
    }
    return next
  },
  4: preferences => {
    const next = { ...preferences }
    for (const key of GRAPH_PROFILED_SETTING_KEYS) {
      if (!Object.hasOwn(preferences, key)) continue
      for (const profile of SETTINGS_PROFILES) {
        const target = profileSettingKey(profile, legacyItemName(key))
        if (!Object.hasOwn(next, target)) next[target] = preferences[key]
      }
    }
    return next
  },
  3: preferences => {
    const next = { ...preferences }
    for (const key of ['heatmap.tierRangeMinIndex', 'heatmap.tierRangeMaxIndex', 'heatmap.tierRangeMinValue', 'heatmap.tierRangeMaxValue']) {
      if (!Object.hasOwn(preferences, key)) continue
      for (const profile of SETTINGS_PROFILES) {
        const target = profileSettingKey(profile, key)
        if (!Object.hasOwn(next, target)) next[target] = preferences[key]
      }
    }
    return next
  },
  1: preferences => {
    const next = { ...preferences }
    for (const key of PROFILED_SETTING_KEYS) {
      if (!Object.hasOwn(preferences, key)) continue
      for (const profile of SETTINGS_PROFILES) {
        const targetKey = profileSettingKey(profile, key)
        if (!Object.hasOwn(next, targetKey)) next[targetKey] = preferences[key]
      }
    }
    return next
  },
  2: preferences => {
    const next = { ...preferences }
    for (const key of PROFILED_SETTING_KEYS) {
      if (!Object.hasOwn(preferences, key)) continue
      for (const profile of SETTINGS_PROFILES) {
        const targetKey = profileSettingKey(profile, key)
        if (!Object.hasOwn(next, targetKey)) next[targetKey] = preferences[key]
      }
    }
    return next
  },
}

export function migratePreferences(raw: Preferences, browser: Preferences = {}): { preferences: Preferences; changed: boolean } {
  const stored = raw[SETTINGS_VERSION_KEY]
  const storedVersion = typeof stored === 'number' && Number.isFinite(stored) ? stored : 0
  if (storedVersion >= SETTINGS_SCHEMA_VERSION) return { preferences: raw, changed: false }

  let next: Preferences = { ...raw }
  for (let version = storedVersion; version < SETTINGS_SCHEMA_VERSION; version += 1) {
    next = MIGRATIONS[version]?.(next, browser) ?? next
  }
  next[SETTINGS_VERSION_KEY] = SETTINGS_SCHEMA_VERSION
  return { preferences: next, changed: true }
}
