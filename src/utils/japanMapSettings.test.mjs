import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  JAPAN_MAP_FIXED,
  JAPAN_MAP_DRAFT_KEY_MAP,
  japanMapSettingKey,
  snapshotMapDefaults,
  snapshotMapManagedDefaults,
} from './japanMapSettings.ts'
import { settingDefaultsFor } from './settingDefaults.ts'

test('일본 지도의 강조 색상은 국내 MARKETRY 모드와 같다', () => {
  assert.equal(JAPAN_MAP_FIXED.strongIndustryColor, settingDefaultsFor(true, 'marketry').strongIndustryColor)
  assert.equal(JAPAN_MAP_FIXED.strongIndustryColor, '#12b8a6')
})

test('지도 기본값은 모드마다 하나다', () => {
  const pick = profile => { const d = snapshotMapDefaults(profile); return [d.boxSizeMarketCapRatio, d.topPickEnabled, d.topPickDepth, d.topPickCount] }
  assert.deepEqual(pick('marketry'), [40, true, 0, 2])
  assert.deepEqual(pick('mine'), [40, true, 0, 2])
  assert.deepEqual(pick('exchange'), [100, false, 0, 2])
})

test('텔레그램 지도는 관리자가 정한 MARKETRY 기본값을 쓰고 형식이 맞지 않는 값은 쓰지 않는다', () => {
  const managed = snapshotMapManagedDefaults({ marketry: { boxSizeMarketCapRatio: 55, selectedMaxDepth: null, decimalPlacesIndex: 2, topPickCount: 'x' }, japan: { boxSizeMarketCapRatio: 9 } })
  assert.deepEqual([managed.boxSizeMarketCapRatio, managed.maxDepth, managed.decimalPlaces, managed.topPickCount], [55, null, 2, 2])
  assert.deepEqual(snapshotMapManagedDefaults(undefined), snapshotMapDefaults('marketry'))
})

test('설정창 항목의 변경 점 이름은 일본 지도 저장 이름으로 바뀐다', () => {
  assert.equal(JAPAN_MAP_DRAFT_KEY_MAP['heatmap.topPickCount'], 'japan.mine.topPickCount')
  assert.equal(JAPAN_MAP_DRAFT_KEY_MAP['heatmap.selectedMaxDepth'], japanMapSettingKey('maxDepth'))
  assert.equal(JAPAN_MAP_DRAFT_KEY_MAP['heatmap.decimalPlacesIndex'], japanMapSettingKey('decimalPlaces'))
})
