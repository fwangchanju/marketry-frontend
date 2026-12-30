import assert from 'node:assert/strict'
import test from 'node:test'
import { profileDefaultForSettingKey, settingSaveTiming, storedSettingKey } from './settingsSchema.ts'
import { snapshotCountRangeLabel, snapshotCountRange } from './snapshotMarketValue.ts'
import { SECOND_TIER_MAX_ITEM, SECOND_TIER_MIN_ITEM, SECOND_TIER_SNAPSHOT, TIER_RANGE_SLOT_ITEM, toTierRangeSlot } from './tierRangeSlot.ts'

test('범위 번호는 1번에서 시작하고 모르는 값도 1번으로 본다', () => {
  assert.deepEqual([undefined, null, 0, 1, 2, '1'].map(toTierRangeSlot), [0, 0, 0, 1, 0, 0])
})

test('2번 범위와 번호는 국가·모드마다 따로 저장하고 1번의 기본값을 따라가지 않는다', () => {
  const defaults = { marketry: { tierRangeMinValue: 1, 'japan.tierRangeMinValue': 300 } }
  for (const item of [SECOND_TIER_MIN_ITEM, SECOND_TIER_MAX_ITEM, TIER_RANGE_SLOT_ITEM]) {
    for (const market of ['korea', 'japan', 'taiwan', 'usa']) {
      const key = `${market}.marketry.${item}`
      assert.equal(storedSettingKey(key), key)
      assert.equal(settingSaveTiming(key), 'now')
      assert.deepEqual(profileDefaultForSettingKey(defaults, key, 'code'), { found: false, value: 'code' })
    }
  }
})

test('해외 2번의 처음 범위는 301위부터 500위까지다', () => {
  const { count, skip } = snapshotCountRange(SECOND_TIER_SNAPSHOT.count, SECOND_TIER_SNAPSHOT.skip)
  assert.equal(snapshotCountRangeLabel(count, skip), '301위 ~ 500위')
})
