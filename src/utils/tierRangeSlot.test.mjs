import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { profileDefaultForSettingKey, settingSaveTiming, storedSettingKey } from './settingsSchema.ts'
import { SECOND_TIER_MAX_ITEM, SECOND_TIER_MIN_ITEM, TIER_RANGE_SLOT_ITEM, toTierRangeSlot } from './tierRangeSlot.ts'

test('범위 번호는 1번에서 시작하고 모르는 값도 1번으로 본다', () => {
  assert.deepEqual([undefined, null, 0, 1, 2, '1'].map(toTierRangeSlot), [0, 0, 0, 1, 0, 0])
})

test('2번 범위와 번호는 모드마다 따로 저장하고 1번의 기본값을 따라가지 않는다', () => {
  const defaults = { marketry: { tierRangeMinValue: 1, 'japan.tierRangeMinValue': 300 } }
  for (const item of [SECOND_TIER_MIN_ITEM, SECOND_TIER_MAX_ITEM, TIER_RANGE_SLOT_ITEM]) {
    const key = `korea.marketry.${item}`
    assert.equal(storedSettingKey(key), key)
    assert.equal(settingSaveTiming(key), 'now')
    assert.deepEqual(profileDefaultForSettingKey(defaults, key, 'code'), { found: false, value: 'code' })
  }
})

test('일본·대만·미국의 범위는 번호를 읽지 않는다', () => {
  const source = readFileSync(new URL('../markets/useSnapshotTierRange.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /tierRangeSlot|tierRange2|SECOND_TIER/)
})
