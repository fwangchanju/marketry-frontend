import test from 'node:test'
import assert from 'node:assert/strict'
import { alignDayFlow, flowShape, groupFlow } from './dayFlow.ts'

const flow = { times: ['2026-12-23T09:00:00', '2026-12-23T09:05:00', '2026-12-23T09:10:00'], changeRates: { A: [1, 2, 3], B: [null, -2, -1] } }

test('화면에 그릴 시각만 순서대로 고르고 저장되지 않은 시각은 비운다', () => {
  const aligned = alignDayFlow(flow, ['2026-12-23T09:05:00', '2026-12-23T09:15:00'])
  assert.deepEqual(aligned.changeRates, { A: [2, null], B: [-2, null] })
})

test('그룹은 그 시각에 값이 있는 종목만 시가총액으로 가중한다', () => {
  const items = [{ stockCode: 'A', totalMarketValue: 3 }, { stockCode: 'B', totalMarketValue: 1 }, { stockCode: '없음', totalMarketValue: 100 }]
  assert.deepEqual(groupFlow(items, flow, false), [1, 1, 2])
  assert.deepEqual(groupFlow(items, flow, true), [1, 0, 1])
  assert.deepEqual(groupFlow([{ stockCode: '없음', totalMarketValue: 1 }], flow, false), [null, null, null])
})

test('전일 종가를 늘 범위에 넣고 장중에는 지금 시각까지만 그린다', () => {
  const shape = flowShape([1, 2, 4], 5)
  assert.equal(shape.zeroY, 100)
  assert.deepEqual(shape.end, { x: 50, y: 0 })
  assert.equal(flowShape([null, 1, null], 3), null)
})
