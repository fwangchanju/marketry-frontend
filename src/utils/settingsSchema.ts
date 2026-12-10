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
export const SETTINGS_SCHEMA_VERSION = 7

export type SettingsProfile = 'exchange' | 'marketry' | 'mine'
export const SETTINGS_PROFILES: SettingsProfile[] = ['exchange', 'marketry', 'mine']

// 저장 이름 규칙(2026-12-07): 시장.모드.항목 — 예) korea.mine.boxSizeMarketCapRatio, japan.marketry.topPickCount.
// 시장은 korea·japan·usa, 모드는 exchange(거래소)·marketry·mine(내 기준)이다. 세 시장이 같이 쓰는 값만 shared.모드.항목이다.
// 코드 안의 항목 이름(설정창 항목이 적어 둔 'heatmap.…')은 그대로 두고, 저장할 때 이 규칙으로 바꾼다.
// 옛 이름(heatmap.profile.…, japan.map.…, groupPage.…, treemap.…)은 MIGRATIONS[5]와 브라우저 저장값 옮기기(storageKeys.ts)가 옮긴다.
export type SettingMarket = 'korea' | 'japan' | 'usa' | 'taiwan'

// 항목 이름만 남긴다: 'heatmap.' 앞머리를 떼고, 그래프 항목은 세 시장 같은 이름으로 맞춘다.
export function settingItemName(item: string): string {
  const name = item.startsWith('heatmap.') ? item.slice('heatmap.'.length) : item
  if (name === 'groupPage.graphMode') return 'graphMode'
  if (name === 'groupPage.depth' || name === 'groupDepth') return 'graphDepth'
  return name
}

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

// 설정창 항목이 적어 둔 이름 → 내 기준 색상의 실제 저장 이름(세 시장 공통).
export const MINE_COLOR_SETTING_KEYS: Readonly<Record<string, string>> = {
  'heatmap.colorCustomOn': profileSettingKey('mine', 'heatmap.colorCustomOn'),
  'heatmap.strongIndustryColor': profileSettingKey('mine', 'heatmap.strongIndustryColor'),
}

// 거래소·MARKETRY 모드 값인지(세 시장). 이 값들은 서버가 아니라 이 브라우저에 저장한다.
export function isBrowserProfileKey(key: string): boolean {
  return /^(korea|japan|usa|taiwan)\.(exchange|marketry)\./.test(key)
}

// 관리 기본값(default_preference)에서 찾을 자리. 한국 거래소·MARKETRY만 기본값을 둔다(일본·미국 기본값은 시장별 묶음으로 따로 읽는다).
export function profileFromSettingKey(key: string): { profile: 'exchange' | 'marketry'; key: string } | null {
  const match = /^korea\.(exchange|marketry)\.(.+)$/.exec(key)
  return match ? { profile: match[1] as 'exchange' | 'marketry', key: match[2] } : null
}

// 옛 저장 이름 → 지금 이름. null이면 더는 쓰지 않는 값이라 지운다. 지금 이름이거나 모르는 이름은 그대로 돌려준다.
export function renameSettingKey(key: string): string | null {
  let match = /^heatmap\.profile\.(exchange|marketry|mine)\.(japan|usa)\.map\.(.+)$/.exec(key)
  if (match) return marketSettingKey(match[2] as SettingMarket, match[1] as SettingsProfile, match[3])
  match = /^heatmap\.profile\.(exchange|marketry|mine)\.(.+)$/.exec(key)
  if (match) return marketSettingKey('korea', match[1] as SettingsProfile, match[2])
  match = /^(japan|usa)\.map\.(.+)$/.exec(key)
  if (match) return marketSettingKey(match[1] as SettingMarket, 'mine', match[2])
  if (key === 'heatmap.isCustom') return 'korea.isCustom'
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
  const settings = scoped ? profiles?.[scoped.profile] : undefined
  if (!scoped || !settings || !Object.hasOwn(settings, scoped.key)) return { found: false, value: fallback }
  return { found: true, value: settings[scoped.key] as T }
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

const MIGRATIONS: Record<number, (preferences: Preferences) => Preferences> = {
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
        const target = profileSettingKey(profile, key)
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

export function migratePreferences(raw: Preferences): { preferences: Preferences; changed: boolean } {
  const stored = raw[SETTINGS_VERSION_KEY]
  const storedVersion = typeof stored === 'number' && Number.isFinite(stored) ? stored : 0
  if (storedVersion >= SETTINGS_SCHEMA_VERSION) return { preferences: raw, changed: false }

  let next: Preferences = { ...raw }
  for (let version = storedVersion; version < SETTINGS_SCHEMA_VERSION; version += 1) {
    next = MIGRATIONS[version]?.(next) ?? next
  }
  next[SETTINGS_VERSION_KEY] = SETTINGS_SCHEMA_VERSION
  return { preferences: next, changed: true }
}
