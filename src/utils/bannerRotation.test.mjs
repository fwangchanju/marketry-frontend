import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clockOffset, rotationIndex, untilListRefresh, untilNextRotation } from './bannerRotation.ts'

test('전환 간격마다 다음 배너로 순환한다', () => {
  assert.deepEqual([0, 9_999, 10_000, 20_000].map(now => rotationIndex(now, 10, 2)), [0, 0, 1, 0])
  assert.deepEqual([0, 5_000, 10_000, 15_000].map(now => rotationIndex(now, 5, 3)), [0, 1, 2, 0])
})

test('다음 전환까지 남은 시간을 준다', () => {
  assert.equal(untilNextRotation(12_500, 10), 7_500)
  assert.equal(untilNextRotation(20_000, 10), 10_000)
})

test('방문자 시계가 많이 틀릴 때만 서버 시각으로 맞춘다', () => {
  assert.equal(clockOffset(100_000, 100_300), 0)
  assert.equal(clockOffset(100_000, 400_000), -300_000)
})

test('목록은 1분마다 받고 곧 바뀌는 배너가 있으면 그때 받는다', () => {
  assert.equal(untilListRefresh(0, null), 60_000)
  assert.equal(untilListRefresh(0, 3_600_000), 60_000)
  assert.equal(untilListRefresh(0, 20_000), 20_250)
  assert.equal(untilListRefresh(20_001, 20_000), 1_000)
})
