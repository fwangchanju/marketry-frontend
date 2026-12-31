import assert from 'node:assert/strict'
import test from 'node:test'
import { planMapHistory, readMapHistory } from './mapHistoryTrail.ts'

test('한 번에 여러 단계를 들어가도 기록은 한 칸이다', () => {
  assert.deepEqual(planMapHistory([0], 0, 2), { push: true, back: 0, rewrite: false, trail: [0, 2] })
  assert.deepEqual(planMapHistory([0, 1], 1, 2), { push: true, back: 0, rewrite: false, trail: [0, 1, 2] })
})

test('경로 줄로 올라오면 깊은 칸을 걷는다', () => {
  assert.deepEqual(planMapHistory([0, 1, 2], 2, 0), { push: false, back: 2, rewrite: false, trail: [0] })
  assert.deepEqual(planMapHistory([0, 1, 2], 2, 1), { push: false, back: 1, rewrite: false, trail: [0, 1] })
})

test('올라온 깊이의 칸이 없으면 깊은 칸 하나를 고쳐 쓴다', () => {
  assert.deepEqual(planMapHistory([0, 2], 2, 1), { push: false, back: 0, rewrite: true, trail: [0, 1] })
  assert.deepEqual(planMapHistory([0, 2, 3], 3, 1), { push: false, back: 1, rewrite: true, trail: [0, 1] })
})

test('다른 페이지에서 바로 들어온 칸은 걷지 않아 뒤로 가기가 그 페이지로 간다', () => {
  assert.deepEqual(planMapHistory([2], 2, 0), { push: false, back: 0, rewrite: true, trail: [0] })
  assert.deepEqual(planMapHistory([2, 3], 3, 0), { push: false, back: 1, rewrite: true, trail: [0] })
})

test('뒤로 가기로 칸이 이미 걷혔으면 기록을 건드리지 않는다', () => {
  assert.deepEqual(planMapHistory([0], 2, 0), { push: false, back: 0, rewrite: false, trail: [0] })
  assert.deepEqual(planMapHistory([0], 2, 1), { push: false, back: 0, rewrite: false, trail: [0] })
})

test('기록 칸의 값이 없거나 맞지 않으면 지금 경로 하나로 본다', () => {
  assert.deepEqual(readMapHistory(null), { path: [], trail: [0] })
  assert.deepEqual(readMapHistory({ heatmapPath: ['가', '나'] }), { path: ['가', '나'], trail: [2] })
  assert.deepEqual(readMapHistory({ heatmapPath: ['가', '나'], heatmapTrail: [0, 2] }), { path: ['가', '나'], trail: [0, 2] })
  assert.deepEqual(readMapHistory({ heatmapPath: ['가'], heatmapTrail: [0, 2] }), { path: ['가'], trail: [1] })
})
