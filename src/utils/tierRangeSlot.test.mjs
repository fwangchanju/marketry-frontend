import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { profileDefaultForSettingKey, settingSaveTiming, storedSettingKey } from './settingsSchema.ts'
import { SECOND_TIER_MAX_ITEM, SECOND_TIER_MIN_ITEM, TIER_RANGE_SLOT_ITEM, toTierRangeSlot } from './tierRangeSlot.ts'

test('범위 번호는 1번에서 시작하고 모르는 값도 1번으로 본다', () => {
  assert.deepEqual([undefined, null, 0, 1, 2, '1'].map(toTierRangeSlot), [0, 0, 0, 1, 0, 0])
})

test('2번 범위와 번호는 1번의 기본값을 따라가지 않는다', () => {
  const defaults = { marketry: { tierRangeMinValue: 1, 'japan.tierRangeMinValue': 300 } }
  for (const item of [SECOND_TIER_MIN_ITEM, SECOND_TIER_MAX_ITEM, TIER_RANGE_SLOT_ITEM]) {
    const key = `korea.marketry.${item}`
    assert.equal(storedSettingKey(key), key)
    assert.equal(settingSaveTiming(key), 'now')
    assert.deepEqual(profileDefaultForSettingKey(defaults, key, 'code'), { found: false, value: 'code' })
  }
})

test('시가총액 범위는 세 모드가 나라마다 한 벌을 같이 쓰고 바로 저장한다', () => {
  const defaults = { marketry: { tierRangeMinValue: 5, 'japan.tierRangeMinValue': 500 }, exchange: { tierRangeMinValue: 7 }, mine: { tierRangeMinValue: 9 } }
  for (const mode of ['marketry', 'exchange', 'mine']) {
    for (const item of ['tierRangeMinValue', 'tierRangeMaxValue', SECOND_TIER_MIN_ITEM, SECOND_TIER_MAX_ITEM, TIER_RANGE_SLOT_ITEM]) {
      assert.equal(storedSettingKey(`korea.${mode}.${item}`), `korea.marketry.${item}`)
      assert.equal(storedSettingKey(`japan.${mode}.${item}`), `japan.marketry.${item}`)
      assert.equal(settingSaveTiming(`korea.${mode}.${item}`), 'now')
    }
    assert.equal(profileDefaultForSettingKey(defaults, `korea.${mode}.tierRangeMinValue`, 0).value, 5)
    assert.equal(profileDefaultForSettingKey(defaults, `japan.${mode}.tierRangeMinValue`, 0).value, 500)
  }
})

test('일본·대만·미국의 범위는 번호를 읽지 않는다', () => {
  const source = readFileSync(new URL('../markets/useSnapshotTierRange.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /tierRangeSlot|tierRange2|SECOND_TIER/)
})
