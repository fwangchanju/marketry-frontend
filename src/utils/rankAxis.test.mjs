import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildRankAxis } from './rankAxis.ts'

const item = (sectorName, value, hiddenCount) => ({ sectorName, value, hiddenCount })

test('축 끝은 가장 긴 막대를 0.5 단위로 올림하고 1보다 작아지지 않는다', () => {
  assert.equal(buildRankAxis([item('금융', 2.1), item('반도체', -1)], true).barOf(item('금융', 2.5)).totalRatio, 1)
  assert.equal(buildRankAxis([item('금융', 0.2)], true).barOf(item('금융', 0.2)).totalRatio, 0.2)
})

test('신규 상장이 다른 항목보다 크게 튀면 끊고 뒤쪽 길이를 줄인다', () => {
  const items = [item('금융', 2), item('신규 상장', 10)]
  const axis = buildRankAxis(items, true)
  const bar = axis.barOf(items[1])
  // 2 × 1.5 = 3에서 끊고, 남은 7의 30%(2.1)는 3의 절반(1.5)까지만 잇는다. 축 끝은 4.5다.
  assert.equal(axis.hasBreak, true)
  assert.deepEqual(bar, { hasBreak: true, primaryRatio: 3 / 4.5, totalRatio: 1, tailRatio: 1.5 / 4.5 })
  assert.equal(axis.barOf(items[0]).hasBreak, false)
})

test('끊김을 끄거나 튀는 값이 신규 상장이 아니면 그대로 그린다', () => {
  assert.equal(buildRankAxis([item('금융', 2), item('신규 상장', 10)], false).hasBreak, false)
  assert.equal(buildRankAxis([item('금융', 2), item('반도체', 10)], true).hasBreak, false)
})

test('"외 N개" 칸은 축 계산에서 뺀다', () => {
  assert.equal(buildRankAxis([item('금융', 2), item('', 50, 3)], true).barOf(item('금융', 2)).totalRatio, 1)
})
