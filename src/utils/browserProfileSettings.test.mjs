import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clearBrowserSetting, readBrowserSetting, readSavedSetting, saveSettingEntries, writeBrowserSetting } from './browserProfileSettings.ts'
import { settingPlace, storedSettingKey } from './settingsSchema.ts'

function memoryStorage() {
  const map = new Map()
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key),
  }
}

test('값마다 저장하는 곳이 정해져 있다', () => {
  for (const [key, place] of [
    ['korea.exchange.stockLabelEnabled', 'browser'], ['japan.marketry.topPickCount', 'browser'],
    ['japan.mine.topPickCount', 'browserOnSave'], ['shared.mine.strongIndustryColor', 'browserOnSave'],
    ['korea.mine.sectorTags', 'account'], ['usa.marketry.excludedSectorKeys', 'account'],
    ['heatmap.isCustom', null],
  ]) assert.equal(settingPlace(key), place, key)
})

test('뜻이 같은 화면 설정은 나라와 상관없이 모드마다 한 자리에 저장한다', () => {
  for (const key of ['korea.marketry.selectedMaxDepth', 'japan.marketry.maxDepth', 'taiwan.marketry.maxDepth']) assert.equal(storedSettingKey(key), 'shared.marketry.maxDepth')
  assert.equal(storedSettingKey('korea.mine.decimalPlacesIndex'), 'shared.mine.decimalPlaces')
  for (const key of ['korea.mine.tierRangeMinValue', 'usa.mine.sectorTags', 'japan.marketry.sectorFilterEnabled']) assert.equal(storedSettingKey(key), key)
})

test('새 자리가 비어 있으면 옛 값을 읽고, 저장한 뒤에는 새 값을 읽는다', async () => {
  const storage = memoryStorage()
  const account = { 'korea.mine.selectedMaxDepth': 2, 'japan.mine.maxDepth': 1, 'japan.mine.tierRangeMinValue': 7 }
  assert.equal(readSavedSetting('japan.mine.maxDepth', account, storage).value, 2)
  assert.equal(readSavedSetting('japan.mine.tierRangeMinValue', account, storage).value, 7)
  await saveSettingEntries([['shared.mine.maxDepth', 3], ['japan.mine.tierRangeMinValue', 9]], async () => assert.fail('계정에 저장하지 않는다'), storage)
  assert.equal(readSavedSetting('korea.mine.selectedMaxDepth', account, storage).value, 3)
  assert.equal(readSavedSetting('japan.mine.tierRangeMinValue', account, storage).value, 9)
  writeBrowserSetting('korea.marketry.boxSizeMarketCapRatio', 40, storage)
  assert.equal(readSavedSetting('usa.marketry.boxSizeMarketCapRatio', {}, storage).value, 40)
})

test('태그는 계정 값을 쓰고, 계정에 없을 때만 브라우저 옛 값을 읽는다', () => {
  const storage = memoryStorage()
  const key = 'korea.marketry.sectorTags'
  writeBrowserSetting(key, { a: 1 }, storage)
  assert.deepEqual(readSavedSetting(key, {}, storage).value, { a: 1 })
  assert.deepEqual(readSavedSetting(key, { [key]: { b: 2 } }, storage).value, { b: 2 })
  assert.equal(readSavedSetting(key, undefined, storage).found, false)
})

test('브라우저에 쓰지 못하면 저장 실패를 알린다', async () => {
  await assert.rejects(saveSettingEntries([['shared.mine.maxDepth', 3]], async () => {}, null))
})

test('쓴 값은 읽을 수 있고, 지우면 없음으로 돌아온다', () => {
  const storage = memoryStorage()
  const key = 'korea.marketry.topPickCount'
  assert.deepEqual(readBrowserSetting(key, storage), { found: false, value: undefined })
  writeBrowserSetting(key, 3, storage)
  assert.deepEqual(readBrowserSetting(key, storage), { found: true, value: 3 })
  clearBrowserSetting(key, storage)
  assert.equal(readBrowserSetting(key, storage).found, false)
})

test('저장소가 없거나 막혀도 예외 없이 기본 동작을 한다', () => {
  assert.equal(readBrowserSetting('korea.exchange.x', null).found, false)
  writeBrowserSetting('korea.exchange.x', 1, null)
  const broken = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') }, removeItem: () => { throw new Error('blocked') } }
  assert.equal(readBrowserSetting('korea.exchange.x', broken).found, false)
  writeBrowserSetting('korea.exchange.x', 1, broken)
  clearBrowserSetting('korea.exchange.x', broken)
})
