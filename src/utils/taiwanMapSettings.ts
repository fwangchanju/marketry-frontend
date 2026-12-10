import { createDefaultColorScale } from './heatmapColorScale.ts'
import { settingDefaultsFor } from './settingDefaults.ts'
import { JAPAN_MAP_DRAFT_KEY_MAP, JAPAN_MAP_SETTING_PREFIX, pickMapPreferenceValues, type SnapshotMapPreferences } from './japanMapSettings.ts'

// 대만 지도의 설정 기본값. 다른 시장처럼 중분류까지 보인다(거래소 업종은 한 단계뿐이라 그 단계만 그린다).
export const TAIWAN_MAP_DEFAULTS: SnapshotMapPreferences = {
  sectorLevelEnabled: true,
  maxDepth: 2,
  depthMetricEnabled: true,
  activeDepthMetric: 'weightedAvgChangeRate',
  depthMetricMinIndex: 0,
  depthMetricMaxIndex: 1, // 대분류~중분류
  boxSizeMarketCapRatio: 100, // 시가총액에 비례
  stockLabelEnabled: true,
  stockLabelModeIndex: 3, // 이름과 등락률
  decimalPlaces: 1,
  topPickEnabled: true,
  topPickDepth: 0,
  topPickCount: 3,
}

// 설정 화면이 없는 값. 강조 색상은 모드에 따라 useSnapshotColorSettings가 정한다.
export const TAIWAN_MAP_FIXED = {
  boxLabelMinAreaPercent: 0.01,
  stockPopupOnHover: false,
  strongIndustryColor: settingDefaultsFor(false, 'marketry').strongIndustryColor,
  colorScale: createDefaultColorScale(),
} as const

// 저장 이름의 앞머리(시장.모드.항목 규칙). 내 기준은 이 이름 그대로 쓰고, MARKETRY·거래소는 snapshotSettingKey가 taiwan.marketry.·taiwan.exchange.로 바꾼다.
export const TAIWAN_MAP_SETTING_PREFIX = 'taiwan.mine.'
// 설정창 항목이 한국 설정 이름으로 적어 둔 변경 점 이름을 대만 저장 이름으로 바꾼다. 항목은 일본과 같다.
export const TAIWAN_MAP_DRAFT_KEY_MAP: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(JAPAN_MAP_DRAFT_KEY_MAP).map(([key, name]) => [key, name.replace(JAPAN_MAP_SETTING_PREFIX, TAIWAN_MAP_SETTING_PREFIX)]),
)
export const TAIWAN_SETTINGS_TAB_STORAGE = { map: 'Map', graph: 'Graph', stock: 'Stock', sector: 'Sector' } as const
export const TAIWAN_REFRESH_HELP = '하루 한 번 종가로 갱신됩니다.'

export function taiwanMapManagedDefaults(profiles: Record<string, unknown> | undefined): SnapshotMapPreferences {
  return { ...TAIWAN_MAP_DEFAULTS, ...pickMapPreferenceValues(profiles?.taiwan) }
}

export function isTaiwanMapCapture() {
  return window.location.pathname === '/map/taiwan' && new URLSearchParams(window.location.search).get('capture') === 'mobile'
}
