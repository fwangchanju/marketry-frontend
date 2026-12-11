import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isResettableSetting, marketSettingKey, migratePreferences, readSavedSetting, settingSaveTiming, storedSettingKey, profileDefaultForSettingKey, profileFromSettingKey, profileSettingKey, renameSettingKey } from './settingsSchema.ts'

test('새 기본값 조회 키는 기본값을 모드마다 하나에서 찾는다(내 기준은 MARKETRY를 따른다)', () => {
  assert.deepEqual(profileFromSettingKey(profileSettingKey('marketry', 'heatmap.boxSizeMarketCapRatio')), {
    profile: 'marketry', key: 'boxSizeMarketCapRatio',
  })
  assert.deepEqual(profileFromSettingKey(profileSettingKey('exchange', 'heatmap.tierRangeMaxValue')), {
    profile: 'exchange', key: 'tierRangeMaxValue',
  })
  assert.deepEqual(profileFromSettingKey(profileSettingKey('mine', 'heatmap.boxSizeMarketCapRatio')), { profile: 'marketry', key: 'boxSizeMarketCapRatio' })
  assert.deepEqual(profileFromSettingKey('taiwan.exchange.maxDepth'), { profile: 'exchange', key: 'selectedMaxDepth' })
  // 시가총액 범위는 한국만, 내 기준 색상과 제외 그룹은 관리 기본값을 쓰지 않는다.
  for (const key of ['japan.marketry.tierRangeMinValue', 'shared.mine.strongIndustryColor', 'korea.marketry.excludedSectorKeys']) assert.equal(profileFromSettingKey(key), null, key)
  assert.equal(profileFromSettingKey('heatmap.colorScale'), null)
})

test('비어 있거나 false인 명시적 기본값도 저장된 값으로 구분한다', () => {
  const defaults = { marketry: { colorCustomOn: false, tierRangeMaxValue: null } }
  assert.deepEqual(profileDefaultForSettingKey(defaults, profileSettingKey('marketry', 'heatmap.colorCustomOn'), true), { found: true, value: false })
  assert.deepEqual(profileDefaultForSettingKey(defaults, profileSettingKey('marketry', 'heatmap.tierRangeMaxValue'), 500), { found: true, value: null })
  assert.deepEqual(profileDefaultForSettingKey(defaults, profileSettingKey('exchange', 'heatmap.boxSizeMarketCapRatio'), 45), { found: false, value: 45 })
})

test('나누기 전의 옛 값은 내 기준의 나라 공통 값이 된다', () => {
  const result = migratePreferences({
    'settings.version': 1,
    'heatmap.selectedMaxDepth': 2,
    [profileSettingKey('marketry', 'heatmap.selectedMaxDepth')]: 1,
    'heatmap.boxSizeMarketCapRatio': 45,
  })

  assert.equal(result.changed, true)
  assert.equal(result.preferences['settings.version'], 8)
  assert.equal(result.preferences['shared.mine.maxDepth'], 2)
  // 프로필로 나누기 전의 옛 값은 옮긴 뒤 지운다.
  assert.equal(Object.hasOwn(result.preferences, 'heatmap.boxSizeMarketCapRatio'), false)
  assert.equal(result.preferences['shared.mine.boxSizeMarketCapRatio'], 45)
})

test('새 스키마는 다시 이관하지 않는다', () => {
  const raw = { 'settings.version': 8, [profileSettingKey('exchange', 'heatmap.selectedMaxDepth')]: 1 }
  const result = migratePreferences(raw)
  assert.equal(result.changed, false)
  assert.equal(result.preferences, raw)
})

test('저장 이름은 시장.모드.항목이다', () => {
  assert.equal(profileSettingKey('mine', 'heatmap.boxSizeMarketCapRatio'), 'korea.mine.boxSizeMarketCapRatio')
  assert.equal(profileSettingKey('exchange', 'groupPage.depth'), 'korea.exchange.graphDepth')
  assert.equal(profileSettingKey('marketry', 'groupPage.graphMode'), 'korea.marketry.graphMode')
  assert.equal(marketSettingKey('japan', 'marketry', 'groupDepth'), 'japan.marketry.graphDepth')
  // 내 기준 색상은 세 시장이 같이 쓴다.
  assert.equal(profileSettingKey('mine', 'heatmap.colorCustomOn'), 'shared.mine.colorCustomOn')
  assert.equal(profileSettingKey('marketry', 'heatmap.colorCustomOn'), 'korea.marketry.colorCustomOn')
})

test('옛 저장 이름을 지금 이름으로 바꾸고, 더는 쓰지 않는 값은 지운다', () => {
  const cases = {
    'heatmap.profile.mine.boxSizeMarketCapRatio': 'korea.mine.boxSizeMarketCapRatio',
    'heatmap.profile.exchange.selectedMaxDepth': 'korea.exchange.selectedMaxDepth',
    'heatmap.profile.mine.groupPage.graphMode': 'korea.mine.graphMode',
    'heatmap.profile.marketry.groupPage.depth': 'korea.marketry.graphDepth',
    'heatmap.profile.mine.strongIndustryColor': 'shared.mine.strongIndustryColor',
    'heatmap.profile.marketry.japan.map.topPickCount': 'japan.marketry.topPickCount',
    'heatmap.profile.marketry.usa.map.excludedSectorKeysMigrated': 'usa.marketry.excludedSectorKeysMigrated',
    'japan.map.topPickDepth': 'japan.mine.topPickDepth',
    'usa.map.groupDepth': 'usa.mine.graphDepth',
    'heatmap.isCustom': 'korea.isCustom',
    'heatmap.boxSizeMarketCapRatio': null,
    'groupPage.graphMode': null,
    'treemap.settingsBookmarks': null,
    'marketMap.taxonomySelection': null,
    'settings.version': 'settings.version',
    'korea.mine.topPickCount': 'korea.mine.topPickCount',
  }
  for (const [from, to] of Object.entries(cases)) assert.equal(renameSettingKey(from), to, from)
})

test('5에서 6으로 옮길 때 이미 새 이름 값이 있으면 그 값을 남긴다', () => {
  const { preferences, changed } = migratePreferences({
    'settings.version': 5,
    'heatmap.profile.mine.topPickCount': 1,
    'korea.mine.topPickCount': 3,
    'japan.map.topPickCount': 2,
    'treemap.boxSizeMarketCapRatio': 70,
  })
  assert.equal(changed, true)
  assert.deepEqual(preferences, { 'settings.version': 8, 'shared.mine.topPickCount': 3 })
})

test('저장하는 때는 값마다 정해져 있다', () => {
  for (const key of ['korea.exchange.stockLabelEnabled', 'japan.marketry.topPickCount', 'korea.mine.sectorTags', 'korea.exchange.excludedSectorNames', 'common.stockChartTrigger']) assert.equal(settingSaveTiming(key), 'now', key)
  for (const key of ['japan.mine.topPickCount', 'shared.mine.strongIndustryColor', 'korea.isCustom']) assert.equal(settingSaveTiming(key), 'onSave', key)
})

test('뜻이 같은 화면 설정은 나라와 상관없이 모드마다 한 자리에 저장한다', () => {
  for (const key of ['korea.marketry.selectedMaxDepth', 'japan.marketry.maxDepth', 'taiwan.marketry.maxDepth']) assert.equal(storedSettingKey(key), 'shared.marketry.maxDepth')
  for (const key of ['korea.mine.tierRangeMinValue', 'usa.mine.sectorTags', 'japan.marketry.sectorFilterEnabled']) assert.equal(storedSettingKey(key), key)
  const account = { 'shared.mine.maxDepth': 3, 'shared.mine.activeDepthMetric': [0, 1] }
  assert.deepEqual(readSavedSetting('usa.mine.maxDepth', account), { found: true, value: 3 })
  assert.equal(readSavedSetting('japan.mine.activeDepthMetric', account).found, false)
  assert.equal(readSavedSetting('korea.mine.activeDepthMetric', account).found, true)
  assert.equal(readSavedSetting('usa.mine.maxDepth', undefined).found, false)
})

test('이 브라우저에 저장했던 값을 계정으로 한 번 옮긴다', () => {
  const account = {
    'settings.version': 7, 'shared.mine.maxDepth': 1, 'korea.mine.sectorTags': { a: 1 },
    'korea.mine.topPickCount': 4, 'japan.mine.topPickCount': 5, 'japan.mine.tierRangeMinValue': 7, 'korea.marketry.tierRangeMinValue': 1, 'korea.marketry.topPickCount': 1,
  }
  const browser = {
    'shared.mine.maxDepth': 3, 'korea.mine.sectorTags': { b: 2 }, 'usa.marketry.sectorTags': { c: 3 },
    'korea.marketry.boxSizeMarketCapRatio': 60, 'japan.marketry.boxSizeMarketCapRatio': 70, 'common.stockChartTrigger': 'click',
  }
  const { preferences, changed } = migratePreferences(account, browser)
  assert.equal(changed, true)
  assert.deepEqual(preferences, {
    'settings.version': 8, 'shared.mine.maxDepth': 3, 'korea.mine.sectorTags': { a: 1 }, 'usa.marketry.sectorTags': { c: 3 },
    'shared.mine.topPickCount': 4, 'japan.mine.tierRangeMinValue': 7, 'shared.marketry.boxSizeMarketCapRatio': 60, 'common.stockChartTrigger': 'click',
  })
  assert.equal(migratePreferences(preferences, browser).changed, false)
})

test('기본값으로 되돌리기는 그 모드의 화면 설정만 지운다', () => {
  for (const key of ['shared.mine.maxDepth', 'taiwan.mine.tierRangeMinValue']) assert.equal(isResettableSetting(key, 'mine'), true, key)
  for (const key of ['shared.marketry.maxDepth', 'korea.mine.sectorTags', 'korea.mine.sectorFilterEnabled', 'japan.mine.excludedSectorKeys', 'common.stockChartTrigger', 'settings.version']) assert.equal(isResettableSetting(key, 'mine'), false, key)
})
