import { createDefaultColorScale } from './heatmapColorScale.ts'
import { settingDefaultsFor } from './settingDefaults.ts'
import { JAPAN_MAP_DRAFT_KEY_MAP, JAPAN_MAP_SETTING_PREFIX } from './japanMapSettings.ts'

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
export const TAIWAN_REFRESH_HELP = '5분마다 갱신됩니다.\n시세는 약 20분 지연됩니다.'

export function isTaiwanMapCapture() {
  return window.location.pathname === '/map/taiwan' && new URLSearchParams(window.location.search).get('capture') === 'mobile'
}
