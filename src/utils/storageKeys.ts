import { renameSettingKey } from './settingsSchema.ts'

// 이 브라우저에 저장하는 이름 규칙(2026-12-07): 점으로 잇는 영어 이름(예: settingsPanel.open, chart.trigger).
// 설정 값은 settingsSchema.ts의 시장.모드.항목 규칙을 따르고, 거래소·MARKETRY 값은 settings.browser.v1. 아래에 둔다.
// 옛 이름은 처음 한 번 migrateBrowserStorage가 옮긴다(옮긴 뒤에는 storage.version으로 다시 돌지 않는다).
export const STORAGE_VERSION_KEY = 'storage.version'
export const STORAGE_VERSION = 3

const RENAMED: Readonly<Record<string, string>> = {
  'heatmap.taxonomySelection': 'mode.selection',
  'mobile.taxonomySelection': 'mobile.modeSelection',
  'admin-default-exchange-taxonomy': 'admin.defaultExchangeMode',
  'settings-panel-open': 'settingsPanel.open',
  'settings-panel-on-left': 'settingsPanel.onLeft',
  'marketry:stock-chart-trigger': 'chart.trigger',
  'marketry:stock-chart-hidden-averages': 'chart.hiddenAverages',
  'marketry:stock-popup-on-hover': 'chart.popupOnHover',
  'marketry-home-frame-order': 'summary.frameOrder',
  'marketry:mobile-map-guide-hidden-until': 'mobile.mapGuideHiddenUntil',
}
const TAB_PREFIX_OLD = 'marketry:settings-panel-tab:'
const SCREENSHOT_PREFIX_OLD = 'marketry-screenshot-capture:'
export const SCREENSHOT_PREFIX = 'screenshot.capture.'
// 더는 쓰지 않는 옛 값(이름이 바뀐 옛 설정창 위치, 옛 업종 순서)
const RETIRED = new Set(['settings-sidebar-on-left', 'marketry:custom-sector-order'])
export const SETTINGS_TAB_PREFIX = 'settingsPanel.tab.'
const BROWSER_SETTING_PREFIX = 'settings.browser.v1.'

// SUMMARY 설정창 탭을 Home으로 저장하던 이름(2026-12-23에 바꿨다)
const SUMMARY_TAB_OLD = `${SETTINGS_TAB_PREFIX}Home`
const SUMMARY_TAB = `${SETTINGS_TAB_PREFIX}Summary`

// 저장된 값이 옛 이름인 것. SECTOR·STOCK 설정창의 편집 탭 id가 custom이었다(2026-12-23에 sheet로 바꿨다).
export function renameStorageValue(key: string, value: string): string {
  return key.startsWith(SETTINGS_TAB_PREFIX) && value === 'custom' ? 'sheet' : value
}

// 옛 이름 → 지금 이름. null이면 지운다. 바꿀 것이 없으면 이름 그대로다.
export function renameStorageKey(key: string): string | null {
  if (Object.hasOwn(RENAMED, key)) return RENAMED[key]
  if (key.startsWith(TAB_PREFIX_OLD)) return renameStorageKey(SETTINGS_TAB_PREFIX + key.slice(TAB_PREFIX_OLD.length))
  if (key === SUMMARY_TAB_OLD) return SUMMARY_TAB
  if (key.startsWith(SCREENSHOT_PREFIX_OLD)) return SCREENSHOT_PREFIX + key.slice(SCREENSHOT_PREFIX_OLD.length)
  if (RETIRED.has(key)) return null
  if (key.startsWith(BROWSER_SETTING_PREFIX)) {
    const next = renameSettingKey(key.slice(BROWSER_SETTING_PREFIX.length))
    return next === null ? null : BROWSER_SETTING_PREFIX + next
  }
  // 이름을 트리맵·마켓맵으로 쓰던 때의 값(지금 코드는 읽지 않는다)
  if (/^(treemap|marketMap)\./.test(key)) return null
  return key
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>

// 이미 새 이름의 값이 있으면 그 값을 남기고 옛 값만 지운다.
export function migrateBrowserStorage(storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return
  try {
    if (storage.getItem(STORAGE_VERSION_KEY) === String(STORAGE_VERSION)) return
    const keys: string[] = []
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index)
      if (key !== null) keys.push(key)
    }
    for (const key of keys) {
      const next = renameStorageKey(key)
      const value = storage.getItem(key)
      const nextValue = next === null || value === null ? null : renameStorageValue(next, value)
      if (next === key) {
        if (nextValue !== null && nextValue !== value) storage.setItem(key, nextValue)
        continue
      }
      if (next !== null && nextValue !== null && storage.getItem(next) === null) storage.setItem(next, nextValue)
      storage.removeItem(key)
    }
    storage.setItem(STORAGE_VERSION_KEY, String(STORAGE_VERSION))
  } catch {
    // 저장소가 막혀 있으면 옮기지 않는다(화면은 기본값으로 동작한다).
  }
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}
