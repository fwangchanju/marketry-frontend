import assert from 'node:assert/strict'
import { test } from 'node:test'
import { migrateBrowserStorage, renameStorageKey, STORAGE_VERSION_KEY } from './storageKeys.ts'

function memoryStorage(entries) {
  const map = new Map(Object.entries(entries))
  return {
    get length() { return map.size },
    key: index => [...map.keys()][index] ?? null,
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)) },
    removeItem: key => { map.delete(key) },
    dump: () => Object.fromEntries(map),
  }
}

test('옛 브라우저 저장 이름을 지금 이름으로 바꾼다', () => {
  assert.equal(renameStorageKey('heatmap.taxonomySelection'), 'mode.selection')
  assert.equal(renameStorageKey('settings-panel-open'), 'settingsPanel.open')
  assert.equal(renameStorageKey('marketry:settings-panel-tab:Map'), 'settingsPanel.tab.Map')
  assert.equal(renameStorageKey('settings.browser.v1.heatmap.profile.marketry.topPickCount'), 'settings.browser.v1.korea.marketry.topPickCount')
  assert.equal(renameStorageKey('settings.browser.v1.heatmap.profile.marketry.japan.map.topPickCount'), 'settings.browser.v1.japan.marketry.topPickCount')
  assert.equal(renameStorageKey('treemap.taxonomySelection'), null)
  assert.equal(renameStorageKey('marketMap.taxonomySelection'), null)
  assert.equal(renameStorageKey('marketry-screenshot-capture:mobile'), 'screenshot.capture.mobile')
  assert.equal(renameStorageKey('settings-sidebar-on-left'), null)
  assert.equal(renameStorageKey('marketry:custom-sector-order'), null)
  assert.equal(renameStorageKey('visit.ignore'), 'visit.ignore')
})

test('처음 한 번 옮기고, 새 이름 값이 있으면 그 값을 남긴다', () => {
  const storage = memoryStorage({
    'heatmap.taxonomySelection': '"MINE"',
    'mode.selection': '"KRX"',
    'settings-panel-on-left': 'true',
    'settings.browser.v1.heatmap.profile.exchange.boxSizeMarketCapRatio': '45',
    'treemap.taxonomySelection': '"MINE"',
    'visit.ignore': '1',
  })
  migrateBrowserStorage(storage)
  assert.deepEqual(storage.dump(), {
    'mode.selection': '"KRX"',
    'settingsPanel.onLeft': 'true',
    'settings.browser.v1.korea.exchange.boxSizeMarketCapRatio': '45',
    'visit.ignore': '1',
    [STORAGE_VERSION_KEY]: '3',
  })
  // 두 번째에는 아무것도 하지 않는다.
  storage.setItem('settings-panel-open', 'false')
  migrateBrowserStorage(storage)
  assert.equal(storage.getItem('settings-panel-open'), 'false')
})

test('1번까지 옮긴 브라우저도 남은 옛 이름을 마저 옮긴다', () => {
  const storage = memoryStorage({ [STORAGE_VERSION_KEY]: '1', 'marketry-screenshot-capture:frames': '{"a":1}', 'settings-sidebar-on-left': 'true', 'mode.selection': '"MINE"' })
  migrateBrowserStorage(storage)
  assert.deepEqual(storage.dump(), { 'screenshot.capture.frames': '{"a":1}', 'mode.selection': '"MINE"', [STORAGE_VERSION_KEY]: '3' })
})

test('2번까지 옮긴 브라우저의 설정창 탭 이름을 지금 이름으로 바꾼다', () => {
  const storage = memoryStorage({
    [STORAGE_VERSION_KEY]: '2',
    'settingsPanel.tab.Home': 'special', 'settingsPanel.tab.Sector': 'custom', 'settingsPanel.tab.Stock': 'adminOps', 'mode.selection': '"MINE"',
  })
  migrateBrowserStorage(storage)
  assert.deepEqual(storage.dump(), {
    [STORAGE_VERSION_KEY]: '3',
    'settingsPanel.tab.Summary': 'special', 'settingsPanel.tab.Sector': 'sheet', 'settingsPanel.tab.Stock': 'adminOps', 'mode.selection': '"MINE"',
  })
})

test('가장 옛 이름의 설정창 탭도 한 번에 지금 이름과 값이 된다', () => {
  const storage = memoryStorage({ 'marketry:settings-panel-tab:Home': 'special', 'marketry:settings-panel-tab:Stock': 'custom' })
  migrateBrowserStorage(storage)
  assert.deepEqual(storage.dump(), { 'settingsPanel.tab.Summary': 'special', 'settingsPanel.tab.Stock': 'sheet', [STORAGE_VERSION_KEY]: '3' })
})
