import assert from 'node:assert/strict'
import { test } from 'node:test'
import { graphFlowRange } from './flowRange.ts'

const replay = { times: ['2026-12-23T15:25:00', '2026-12-23T15:35:00'], slotCount: 2, lastShownTime: '2026-12-23T15:30:00' }

test('종가와 지난 날짜는 정규장까지다', () => {
  assert.deepEqual(graphFlowRange(replay, '2026-12-23T15:35:00', 'KOREA'), { times: replay.times, slotCount: 2, labels: ['15:25', '15:30'] })
  assert.equal(graphFlowRange(replay, '2026-12-24T08:10:00', 'KOREA').slotCount, 2)
})

test('합산으로 애프터마켓을 보면 그 시각까지 늘리고 오지 않은 칸은 비워 둔다', () => {
  const range = graphFlowRange(replay, '2026-12-23T15:45:00', 'KOREA')
  assert.deepEqual(range.labels, ['15:25', '15:30', '15:40', '15:45'])
  assert.equal(range.slotCount, 2 + 53)
})

test('장중에는 늘리지 않고, 자료가 없으면 null이다', () => {
  assert.equal(graphFlowRange({ ...replay, slotCount: 79 }, '2026-12-23T15:45:00', 'KOREA').slotCount, 79)
  assert.equal(graphFlowRange(replay, '2026-12-23T15:45:00', 'JAPAN').slotCount, 2)
  assert.equal(graphFlowRange(null, null, 'KOREA'), null)
})
