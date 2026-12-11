import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SNAPSHOT_MARKET_VALUE_DEFAULT_MIN, snapshotMarketValueSteps } from './snapshotMarketValue.ts'
import { JAPAN_MAP_DRAFT_KEY_MAP } from './japanMapSettings.ts'
import { USA_MAP_DRAFT_KEY_MAP } from './usaMapSettings.ts'
import { draftScopeOfKeyMap } from './settingsDraft.ts'

test('일본·미국 시가총액 눈금은 이름이 없고 금액만 오름차순이다', () => {
  for (const unit of ['JPY', 'USD', 'TWD']) {
    const steps = snapshotMarketValueSteps(unit)
    assert.equal(steps.length, unit === 'TWD' ? 7 : 5)
    assert.ok(steps.every(step => step.label === ''))
    assert.equal(steps[0].thresholdValue, 0)
    assert.deepEqual(steps.map(step => step.thresholdValue), [...steps.map(step => step.thresholdValue)].sort((a, b) => a - b))
  }
})

test('눈금은 2026-12-11에 정한 금액이고 처음 하한은 눈금 중 하나다', () => {
  const values = unit => snapshotMarketValueSteps(unit).map(step => step.thresholdValue)
  assert.deepEqual(values('JPY'), [0, 1e12, 2e12, 5e12, 20e12])
  assert.deepEqual(values('USD'), [0, 50e9, 100e9, 200e9, 1e12])
  assert.deepEqual(values('TWD'), [0, 10e9, 20e9, 50e9, 100e9, 300e9, 10e12])
  for (const unit of ['JPY', 'USD', 'TWD']) assert.ok(values(unit).includes(SNAPSHOT_MARKET_VALUE_DEFAULT_MIN[unit]))
})

test('원은 눈금을 만들지 않는다(국내 지도는 서버의 구간 정의를 쓴다)', () => {
  assert.deepEqual(snapshotMarketValueSteps('원'), [])
})

test('시가총액 범위 변경 점 이름은 시장별 범위(japan·usa)로 센다', () => {
  assert.equal(JAPAN_MAP_DRAFT_KEY_MAP['heatmap.tierRangeMinValue'], 'japan.mine.tierRangeMinValue')
  assert.equal(USA_MAP_DRAFT_KEY_MAP['heatmap.tierRangeMaxValue'], 'usa.mine.tierRangeMaxValue')
  assert.equal(draftScopeOfKeyMap(JAPAN_MAP_DRAFT_KEY_MAP), 'japan')
  assert.equal(draftScopeOfKeyMap(USA_MAP_DRAFT_KEY_MAP), 'usa')
})
