import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flowShape } from './dayFlow.ts'
import { currentPriceLabel } from './flowPriceLabels.ts'

test('장중이거나 일찍 끝난 날은 끝점 오른쪽에 적는다', () => {
  assert.deepEqual(currentPriceLabel(flowShape([1, 2], 10), 114, false), { side: 'right', y: 0 })
})

test('0%에 가까우면 전일 종가 점선에서 띄운다', () => {
  const shape = flowShape([2, 0], 10)
  assert.equal(currentPriceLabel(shape, 114, false).y, 114 - 11)
  assert.equal(currentPriceLabel(flowShape([2, 0, -2, 0], 10), 114, true).y, 57 + 11)
})

test('끝까지 찬 날은 선이 지나가지 않는 쪽에 적는다', () => {
  assert.deepEqual(currentPriceLabel(flowShape([0, 1, 2], 3), 100, false), { side: 'inside', y: -14 })
  assert.deepEqual(currentPriceLabel(flowShape([0, 4, 2], 3), 100, false), { side: 'inside', y: 64 })
  assert.deepEqual(currentPriceLabel(flowShape([0, -4, -2], 3), 100, true), { side: 'inside', y: 36 })
})

test('맨 아래에서 끝나면 시각과 겹치지 않게 선과 점선 위에 적는다', () => {
  assert.deepEqual(currentPriceLabel(flowShape([3, ...Array(24).fill(-0.5), -1], 26), 100, true), { side: 'inside', y: 64 })
})
