import { createDefaultColorScale } from './heatmapColorScale.ts'
import { settingDefaultsFor } from './settingDefaults.ts'
import type { SettingsProfile } from './settingsSchema.ts'

export type SnapshotDepthMetric = 'weightedAvgChangeRate' | 'simpleAvgChangeRate' | 'upDownCount' | 'marketValue'

// 네 나라 지도가 같이 쓰는 표시 설정. 나라가 아니라 모드마다 기본값이 하나다(2026-12-11 사용자 결정).
export type SnapshotMapPreferences = {
  sectorLevelEnabled: boolean
  maxDepth: number | null
  depthMetricEnabled: boolean
  activeDepthMetric: SnapshotDepthMetric
  depthMetricMinIndex: number
  depthMetricMaxIndex: number
  boxSizeMarketCapRatio: number
  stockLabelEnabled: boolean
  stockLabelModeIndex: number
  decimalPlaces: number
  topPickEnabled: boolean
  topPickDepth: number
  topPickCount: number
}

export function snapshotMapDefaults(profile: SettingsProfile): SnapshotMapPreferences {
  const defaults = settingDefaultsFor(false, profile)
  return {
    sectorLevelEnabled: defaults.sectorLevelEnabled,
    maxDepth: defaults.maxDepth,
    depthMetricEnabled: true,
    activeDepthMetric: defaults.depthMetric,
    depthMetricMinIndex: defaults.depthMetricMinIndex,
    depthMetricMaxIndex: defaults.depthMetricMaxIndex,
    boxSizeMarketCapRatio: defaults.boxSizeMarketCapRatio,
    stockLabelEnabled: defaults.stockLabelModeIndex !== 0,
    stockLabelModeIndex: defaults.stockLabelModeIndex,
    decimalPlaces: defaults.decimalPlacesIndex,
    topPickEnabled: defaults.topPickEnabled && defaults.topPickCount !== 0,
    topPickDepth: defaults.topPickDepth,
    topPickCount: defaults.topPickCount,
  }
}

// 관리자가 정한 MARKETRY 기본값(항목 이름은 한국 화면의 이름)을 코드 기본값 위에 얹는다. 텔레그램 지도가 쓴다. 형식이 맞지 않는 값은 쓰지 않는다.
const MANAGED_NAMES: Readonly<Record<string, string>> = { maxDepth: 'selectedMaxDepth', decimalPlaces: 'decimalPlacesIndex' }
export function snapshotMapManagedDefaults(profiles: Record<string, Record<string, unknown> | undefined> | undefined): SnapshotMapPreferences {
  const result: Record<string, unknown> = snapshotMapDefaults('marketry')
  for (const [name, fallback] of Object.entries(result)) {
    const value = profiles?.marketry?.[MANAGED_NAMES[name] ?? name]
    if (typeof value === typeof fallback || (name === 'maxDepth' && value === null)) result[name] = value
  }
  return result as SnapshotMapPreferences
}

// 설정 화면이 없는 값은 여기서 고정한다.
export const JAPAN_MAP_FIXED = {
  boxLabelMinAreaPercent: 0.01,
  stockPopupOnHover: false,
  // 한국 지도 MARKETRY 모드의 강조 색상과 같은 값을 그대로 쓴다(청록). 일본 지도·그래프의 업종명과 상위 업종 강조가 같은 색이다.
  strongIndustryColor: settingDefaultsFor(false, 'marketry').strongIndustryColor,
  colorScale: createDefaultColorScale(),
} as const

// 일본 지도 설정의 저장 이름 — 설정창의 저장 버튼을 누르면 계정에 저장된다. 나라 공통 항목은 storedSettingKey가 공통 이름으로 바꾼다.
// 일본 지도 설정은 항목마다 저장 이름을 따로 둔다. 설정창 항목의 저장 안 한 변경 점이 항목별로 찍히게 하기 위해서다.
// 내 기준 저장 이름의 앞머리(시장.모드.항목 규칙, settingsSchema.ts). MARKETRY는 snapshotSettingKey가 japan.marketry.로 바꾼다.
export const JAPAN_MAP_SETTING_PREFIX = 'japan.mine.'
export const japanMapSettingKey = (name: keyof SnapshotMapPreferences) => `${JAPAN_MAP_SETTING_PREFIX}${name}`

// 설정창 항목이 한국 설정 이름으로 적어 둔 변경 점 이름을 일본 지도 저장 이름으로 바꾼다.
export const JAPAN_MAP_DRAFT_KEY_MAP: Readonly<Record<string, string>> = {
  'heatmap.sectorLevelEnabled': japanMapSettingKey('sectorLevelEnabled'),
  'heatmap.selectedMaxDepth': japanMapSettingKey('maxDepth'),
  'heatmap.activeDepthMetric': japanMapSettingKey('activeDepthMetric'),
  'heatmap.depthMetricEnabled': japanMapSettingKey('depthMetricEnabled'),
  'heatmap.depthMetricMinIndex': japanMapSettingKey('depthMetricMinIndex'),
  'heatmap.depthMetricMaxIndex': japanMapSettingKey('depthMetricMaxIndex'),
  'heatmap.boxSizeMarketCapRatio': japanMapSettingKey('boxSizeMarketCapRatio'),
  'heatmap.stockLabelEnabled': japanMapSettingKey('stockLabelEnabled'),
  'heatmap.stockLabelModeIndex': japanMapSettingKey('stockLabelModeIndex'),
  'heatmap.decimalPlacesIndex': japanMapSettingKey('decimalPlaces'),
  'heatmap.topPickEnabled': japanMapSettingKey('topPickEnabled'),
  'heatmap.topPickDepth': japanMapSettingKey('topPickDepth'),
  'heatmap.topPickCount': japanMapSettingKey('topPickCount'),
  // 시가총액 범위는 나라마다 돈 단위가 달라 나라별로 저장한다.
  'heatmap.tierRangeMinValue': `${JAPAN_MAP_SETTING_PREFIX}tierRangeMinValue`,
  'heatmap.tierRangeMaxValue': `${JAPAN_MAP_SETTING_PREFIX}tierRangeMaxValue`,
  'heatmap.sectorFilterEnabled': `${JAPAN_MAP_SETTING_PREFIX}sectorFilterEnabled`,
  'heatmap.stockChangeBasis': `${JAPAN_MAP_SETTING_PREFIX}stockChangeBasis`,
  'heatmap.stockChangeDirection': `${JAPAN_MAP_SETTING_PREFIX}stockChangeDirection`,
  'heatmap.excludedSectorKeys': `${JAPAN_MAP_SETTING_PREFIX}excludedSectorIds`,
}

// 텔레그램 렌더러가 여는 일본 지도 화면인지. 이때는 이 브라우저의 저장값을 쓰지 않고 관리자가 정한 기본값만 쓴다.
export function isJapanMapCapture() {
  return window.location.pathname === '/map/japan' && new URLSearchParams(window.location.search).get('capture') === 'mobile'
}

// 설정창이 고른 탭을 기억하는 이름. 한국 화면과 겹치지 않게 일본 화면마다 따로 둔다.
export const JAPAN_REFRESH_HELP = '5분마다 갱신됩니다.\n시세는 약 20분 지연됩니다.'

// 지도 탭은 한국 지도(pageLabel 'Map')와 같은 이름을 써서 한·미·일 지도를 옮겨도 고른 탭이 유지된다.
// 기억 이름은 한국 화면과 같이 맞춘다(지도 Map, 그래프 Graph, 종목 Stock, 섹터 Sector). 그래서 한·미·일을 옮겨도 같은 화면의 고른 탭이 유지된다.
export const JAPAN_SETTINGS_TAB_STORAGE = { map: 'Map', graph: 'Graph', stock: 'Stock', sector: 'Sector' } as const

// 일본 화면의 Mode는 MARKETRY만 제공해서 다른 분류를 고를 수 없다. 공통 선택 영역에 넘기는 빈 동작이다.
export const NO_TAXONOMY_CHANGE = () => {}
