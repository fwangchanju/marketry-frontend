import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MOBILE_BALANCED_BOX_SIZE_RATIO, normalizeMobileBoxSizeRatio } from './sectorLayoutWeights.ts'

test('균형 비율은 60이고 이전에 저장한 균형값은 새 균형값으로 읽는다', () => {
  assert.equal(MOBILE_BALANCED_BOX_SIZE_RATIO, 60)
  for (const oldRatio of [50, 65, 70, 75]) assert.equal(normalizeMobileBoxSizeRatio(oldRatio), 60)
  assert.equal(normalizeMobileBoxSizeRatio(60), 60)
  assert.equal(normalizeMobileBoxSizeRatio(0), 0)
  assert.equal(normalizeMobileBoxSizeRatio(100), 100)
})
