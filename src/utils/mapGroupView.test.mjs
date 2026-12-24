import assert from 'node:assert/strict'
import test from 'node:test'
import { REST_GROUP_ID, REST_GROUP_NAME, toGroupViewGroups } from './mapGroupView.ts'

const item = (stockCode, totalMarketValue, changeRate) => ({ stockCode, totalMarketValue, changeRate })
const group = (sectorId, sectorName, items, children = []) => ({ sectorId, sectorName, totalMarketValue: 0, weightedAvgChangeRate: null, simpleAvgChangeRate: null, items, children })

test('맨 안쪽 그룹은 그대로 둔다', () => {
  const leaf = group(1, '로봇', [item('A', 100, 1)])
  assert.deepEqual(toGroupViewGroups([leaf]), [leaf])
})

test('하위 그룹과 섞인 종목은 나머지 한 칸으로 묶고 종목을 빠뜨리지 않는다', () => {
  const [parent] = toGroupViewGroups([group(1, '화장품', [item('A', 300, 2), item('B', 100, -2)], [group(2, 'ODM', [item('C', 50, 1)])])])
  assert.equal(parent.items.length, 0)
  assert.deepEqual(parent.children.map(child => child.sectorName), ['ODM', REST_GROUP_NAME])
  const rest = parent.children[1]
  assert.equal(rest.sectorId, REST_GROUP_ID)
  assert.equal(rest.totalMarketValue, 400)
  assert.equal(rest.weightedAvgChangeRate, 1)
  assert.equal(rest.simpleAvgChangeRate, 0)
  assert.deepEqual(rest.items.map(stock => stock.stockCode), ['A', 'B'])
})

test('섞이지 않은 그룹에는 나머지를 만들지 않는다', () => {
  const [parent] = toGroupViewGroups([group(1, '금융', [], [group(2, '은행', [item('A', 1, 1)])])])
  assert.deepEqual(parent.children.map(child => child.sectorName), ['은행'])
})
