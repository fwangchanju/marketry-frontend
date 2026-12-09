import assert from 'node:assert/strict'
import { test } from 'node:test'
import { marketSettingKey, migratePreferences, profileDefaultForSettingKey, profileFromSettingKey, profileSettingKey, renameSettingKey } from './settingsSchema.ts'

test('새 기본값 조회 키는 MARKETRY·거래소 설정만 프로필 기본값으로 연결한다', () => {
  assert.deepEqual(profileFromSettingKey(profileSettingKey('marketry', 'heatmap.boxSizeMarketCapRatio')), {
    profile: 'marketry', key: 'boxSizeMarketCapRatio',
  })
  assert.deepEqual(profileFromSettingKey(profileSettingKey('exchange', 'heatmap.tierRangeMaxValue')), {
    profile: 'exchange', key: 'tierRangeMaxValue',
  })
  assert.equal(profileFromSettingKey(profileSettingKey('mine', 'heatmap.boxSizeMarketCapRatio')), null)
  assert.equal(profileFromSettingKey('heatmap.colorScale'), null)
})

test('비어 있거나 false인 명시적 기본값도 저장된 값으로 구분한다', () => {
  const defaults = { marketry: { excludedSectorKeys: [], colorCustomOn: false, tierRangeMaxValue: null } }
  assert.deepEqual(profileDefaultForSettingKey(defaults, profileSettingKey('marketry', 'heatmap.excludedSectorKeys'), ['seed']), { found: true, value: [] })
  assert.deepEqual(profileDefaultForSettingKey(defaults, profileSettingKey('marketry', 'heatmap.colorCustomOn'), true), { found: true, value: false })
  assert.deepEqual(profileDefaultForSettingKey(defaults, profileSettingKey('marketry', 'heatmap.tierRangeMaxValue'), 500), { found: true, value: null })
  assert.deepEqual(profileDefaultForSettingKey(defaults, profileSettingKey('exchange', 'heatmap.boxSizeMarketCapRatio'), 45), { found: false, value: 45 })
})

test('기존 분류 설정을 세 프로필의 최초 값으로 복사하고 이미 생성된 프로필 값은 보존한다', () => {
  const result = migratePreferences({
    'settings.version': 1,
    'heatmap.selectedMaxDepth': 2,
    [profileSettingKey('marketry', 'heatmap.selectedMaxDepth')]: 1,
    'heatmap.boxSizeMarketCapRatio': 45,
  })

  assert.equal(result.changed, true)
  assert.equal(result.preferences['settings.version'], 7)
  assert.equal(result.preferences[profileSettingKey('exchange', 'heatmap.selectedMaxDepth')], 2)
  assert.equal(result.preferences[profileSettingKey('marketry', 'heatmap.selectedMaxDepth')], 1)
  assert.equal(result.preferences[profileSettingKey('mine', 'heatmap.selectedMaxDepth')], 2)
  // 프로필로 나누기 전의 옛 값은 옮긴 뒤 지운다.
  assert.equal(Object.hasOwn(result.preferences, 'heatmap.boxSizeMarketCapRatio'), false)
  assert.equal(result.preferences['korea.mine.boxSizeMarketCapRatio'], 45)
})

test('새 스키마는 다시 이관하지 않는다', () => {
  const raw = { 'settings.version': 7, [profileSettingKey('exchange', 'heatmap.selectedMaxDepth')]: 1 }
  const result = migratePreferences(raw)
  assert.equal(result.changed, false)
  assert.equal(result.preferences, raw)
})

test('기존 공통 지도 표시값도 세 프로필로 복사해 전환 시 섞이지 않게 한다', () => {
  const result = migratePreferences({
    'settings.version': 2,
    'heatmap.boxSizeMarketCapRatio': 45,
    'heatmap.decimalPlacesIndex': 2,
  })

  assert.equal(result.preferences['settings.version'], 7)
  for (const profile of ['exchange', 'marketry', 'mine']) {
    assert.equal(result.preferences[profileSettingKey(profile, 'heatmap.boxSizeMarketCapRatio')], 45)
    assert.equal(result.preferences[profileSettingKey(profile, 'heatmap.decimalPlacesIndex')], 2)
  }
})

test('공통 시가총액 범위를 각 프로필에 복사하고 기존 프로필 값은 유지한다', () => {
  const mine = profileSettingKey('mine', 'heatmap.tierRangeMinValue')
  const { preferences } = migratePreferences({ 'settings.version': 3, 'heatmap.tierRangeMinValue': 500, 'heatmap.tierRangeMaxValue': null, [mine]: 1000 })
  assert.equal(preferences[mine], 1000)
  for (const profile of ['exchange', 'marketry']) {
    assert.equal(preferences[profileSettingKey(profile, 'heatmap.tierRangeMinValue')], 500)
    assert.equal(preferences[profileSettingKey(profile, 'heatmap.tierRangeMaxValue')], null)
  }
})

test('그래프 페이지의 비교 그래프 켜기와 업종 단계를 세 분류의 처음 값으로 복사한다', () => {
  const result = migratePreferences({
    'settings.version': 4,
    'groupPage.graphMode': 'delta',
    'groupPage.depth': 2,
    [profileSettingKey('mine', 'groupPage.depth')]: 3,
  })

  assert.equal(result.changed, true)
  assert.equal(result.preferences['settings.version'], 7)
  for (const profile of ['exchange', 'marketry', 'mine']) {
    assert.equal(result.preferences[profileSettingKey(profile, 'groupPage.graphMode')], 'delta')
  }
  assert.equal(result.preferences[profileSettingKey('exchange', 'groupPage.depth')], 2)
  assert.equal(result.preferences[profileSettingKey('marketry', 'groupPage.depth')], 2)
  assert.equal(result.preferences[profileSettingKey('mine', 'groupPage.depth')], 3)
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
  assert.deepEqual(preferences, { 'settings.version': 7, 'korea.mine.topPickCount': 3, 'japan.mine.topPickCount': 2 })
})

test('일본·미국 그래프 설정을 내 기준 값으로 옮기고 옛 값과 이미 있는 내 기준 값은 그대로 둔다', () => {
  const { preferences } = migratePreferences({
    'settings.version': 6,
    'japan.graph.graphDepth': 2,
    'japan.graph.graphMode': 'delta',
    'usa.graph.avgChangeRateUseSimple': true,
    'usa.mine.avgChangeRateUseSimple': false,
  })
  assert.equal(preferences['settings.version'], 7)
  assert.equal(preferences['japan.mine.graphDepth'], 2)
  assert.equal(preferences['japan.mine.graphMode'], 'delta')
  assert.equal(preferences['usa.mine.avgChangeRateUseSimple'], false)
  assert.equal(preferences['japan.graph.graphDepth'], 2)
  assert.equal(Object.hasOwn(preferences, 'japan.marketry.graphDepth'), false)
})
