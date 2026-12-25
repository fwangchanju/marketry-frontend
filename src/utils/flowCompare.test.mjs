import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createFlowSlotStore, detailNodes, flowScale, lastPointAt, spreadLabels, subgroupListPath, timeTicks } from './flowCompare.ts'

const node = (sectorId, children = []) => ({ sectorId, sectorName: String(sectorId), children, items: [] })

test('하위 그룹으로 들어간 길을 따라가고, 사라진 그룹에서 멈춘다', () => {
  const root = node(1, [node(2, [node(3)])])
  assert.deepEqual(detailNodes(root, []).map(item => item.sectorId), [1])
  assert.deepEqual(detailNodes(root, [2, 3]).map(item => item.sectorId), [1, 2, 3])
  assert.deepEqual(detailNodes(root, [2, 9]).map(item => item.sectorId), [1, 2])
})

test('맨 아래 그룹에서는 한 단계 위의 하위 그룹 목록을 그대로 둔다', () => {
  const root = node(1, [node(2, [node(3)]), node(4)])
  const listOf = path => subgroupListPath(detailNodes(root, path), item => item.children.length > 0).map(item => item.sectorId)
  assert.deepEqual(listOf([]), [1])
  assert.deepEqual(listOf([2]), [1, 2])
  assert.deepEqual(listOf([2, 3]), [1, 2])
  assert.deepEqual(listOf([4]), [1])
  assert.deepEqual(subgroupListPath([node(9)], () => false).map(item => item.sectorId), [9])
})

test('범위에는 늘 0%가 있고 눈금은 0%를 빼고 6칸을 넘지 않는다', () => {
  const up = flowScale([[1, 3], [null, 5]])
  assert.ok(up.low < 0 && up.high > 5)
  assert.deepEqual(up.ticks, [1, 2, 3, 4, 5])
  assert.deepEqual(flowScale([[-0.3, 0.3]]).ticks, [-0.2, 0.2])
  assert.ok(flowScale([[29.9, -29.9]]).ticks.length <= 6)
  assert.ok(Number.isFinite(flowScale([]).high))
})

test('값이 없는 시각은 그 앞의 마지막 값을 쓴다', () => {
  assert.deepEqual(lastPointAt([1, null, 3], 1), { slot: 0, value: 1 })
  assert.deepEqual(lastPointAt([1, 2], 9), { slot: 1, value: 2 })
  assert.equal(lastPointAt([null, 2], 0), null)
})

test('이름표는 간격을 지키며 범위 안에 둔다', () => {
  assert.deepEqual(spreadLabels([50, 52, 200], 30, 10, 300), [50, 80, 200])
  assert.deepEqual(spreadLabels([290, 295], 30, 10, 300), [270, 300])
})

test('가로축에는 첫 시각과 정각만 겹치지 않게 적는다', () => {
  const labels = ['09:30', '09:55', '10:00', '10:30', '11:00', '12:00']
  assert.deepEqual(timeTicks(labels, slot => slot * 20, 50, 1000), [0, 4])
  assert.deepEqual(timeTicks(labels, slot => slot * 100, 50, 1000), [0, 2, 4, 5])
  assert.deepEqual(timeTicks(labels, slot => slot * 100, 50, 450), [0, 2, 4])
})

test('점선 칸은 바뀔 때만 알린다', () => {
  const store = createFlowSlotStore()
  let count = 0
  const stop = store.subscribe(() => { count += 1 })
  store.set(3)
  store.set(3)
  store.set(null)
  stop()
  store.set(5)
  assert.equal(count, 2)
  assert.equal(store.get(), 5)
})
