import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flowSlotAt, flowSlotLabels } from './flowCursor.ts'

const chart = { left: 100, right: 256, width: 156 }

test('마우스 자리를 가장 가까운 5분 칸으로 맞춘다', () => {
  assert.equal(flowSlotAt(100, chart, 79), 0)
  assert.equal(flowSlotAt(102.9, chart, 79), 1)
  assert.equal(flowSlotAt(256, chart, 79), 78)
})

test('선 밖이거나 칸이 모자라면 점선을 세우지 않는다', () => {
  assert.equal(flowSlotAt(99, chart, 79), null)
  assert.equal(flowSlotAt(257, chart, 79), null)
  assert.equal(flowSlotAt(120, chart, 1), null)
})

test('마지막 칸은 시계에 보이는 마감 시각이다', () => {
  assert.deepEqual(flowSlotLabels({ times: ['2026-12-23T15:25:00', '2026-12-23T15:35:00'], lastShownTime: '2026-12-23T15:30:00' }), ['15:25', '15:30'])
  assert.deepEqual(flowSlotLabels(null), [])
})
