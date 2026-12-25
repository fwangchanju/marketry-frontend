import test from 'node:test'
import assert from 'node:assert/strict'
import { alignDayFlow, alignIndexFlow, flowShape, groupFlow } from './dayFlow.ts'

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

test('한 시각만 종목이 빠진 칸은 비우고, 장 초반처럼 처음부터 적은 칸은 그대로 쓴다', () => {
  const items = [{ stockCode: 'A', totalMarketValue: 1 }, { stockCode: 'B', totalMarketValue: 1 }]
  const gap = { times: ['a', 'b', 'c', 'd'], changeRates: { A: [4, 2, 9, 2], B: [null, 0, null, 0] } }
  assert.deepEqual(groupFlow(items, gap, false), [4, 1, null, 1])
})

test('지수는 비어 있는 마감 칸만 바로 다음 칸의 마감 값으로 채운다', () => {
  const quotes = [['15:50', 1], ['16:05', 3], ['16:10', 4]].map(([time, changeRate]) => ({ snapshotTime: `2026-12-23T${time}:00`, changeRate }))
  const times = ['15:50', '15:55', '16:00'].map(time => `2026-12-23T${time}:00`)
  assert.deepEqual(alignIndexFlow(quotes, times, '16:00'), [1, null, 3])
  assert.deepEqual(alignIndexFlow(quotes, times, null), [1, null, null])
  // 마감 칸에 값이 있으면 그 값을 쓰고, 다음 칸도 아직 없으면(마감 직후) 비워 둔다.
  assert.deepEqual(alignIndexFlow([...quotes, { snapshotTime: '2026-12-23T16:00:00', changeRate: 2 }], times, '16:00'), [1, null, 2])
  assert.deepEqual(alignIndexFlow(quotes.slice(0, 1), times, '16:00'), [1, null, null])
})
