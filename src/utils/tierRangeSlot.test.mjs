import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { profileDefaultForSettingKey, settingSaveTiming, storedSettingKey } from './settingsSchema.ts'
import { SECOND_TIER_MAX_ITEM, SECOND_TIER_MIN_ITEM, SECOND_TIER_KOREA, THIRD_TIER_KOREA, THIRD_TIER_MAX_ITEM, THIRD_TIER_MIN_ITEM } from './tierRangeSlot.ts'

test('켜진 번호는 저장하지 않고 1번에서 시작한다', () => {
  const source = readFileSync(new URL('../hooks/useMarketValueTierRange.ts', import.meta.url), 'utf8')
  assert.match(source, /useTransientSetting<TierRangeSlot>\('heatmap\.tierRangeSlot', 0\)/)
})

test('2번·3번 범위는 1번의 기본값을 따라가지 않는다', () => {
  const defaults = { marketry: { tierRangeMinValue: 1, 'japan.tierRangeMinValue': 300 } }
  for (const item of [SECOND_TIER_MIN_ITEM, SECOND_TIER_MAX_ITEM, THIRD_TIER_MIN_ITEM, THIRD_TIER_MAX_ITEM]) {
    const key = `korea.marketry.${item}`
    assert.equal(storedSettingKey(key), key)
    assert.equal(settingSaveTiming(key), 'now')
    assert.deepEqual(profileDefaultForSettingKey(defaults, key, 'code'), { found: false, value: 'code' })
  }
})

test('2번과 3번의 처음 범위는 2,000억에서 겹치지 않게 이어진다', () => {
  assert.deepEqual(SECOND_TIER_KOREA, { min: 2e11, max: 1e12 })
  assert.deepEqual(THIRD_TIER_KOREA, { min: 5e10, max: SECOND_TIER_KOREA.min })
})

test('시가총액 범위는 세 모드가 나라마다 한 벌을 같이 쓰고 바로 저장한다', () => {
  const defaults = { marketry: { tierRangeMinValue: 5, 'japan.tierRangeMinValue': 500 }, exchange: { tierRangeMinValue: 7 }, mine: { tierRangeMinValue: 9 } }
  for (const mode of ['marketry', 'exchange', 'mine']) {
    for (const item of ['tierRangeMinValue', 'tierRangeMaxValue', SECOND_TIER_MIN_ITEM, SECOND_TIER_MAX_ITEM, THIRD_TIER_MIN_ITEM, THIRD_TIER_MAX_ITEM]) {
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
  assert.doesNotMatch(source, /tierRangeSlot|tierRange[23]|SECOND_TIER|THIRD_TIER/)
})
