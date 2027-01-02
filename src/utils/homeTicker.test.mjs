import assert from 'node:assert/strict'
import { test } from 'node:test'
import { tickerRows } from './homeTicker.ts'

const groups = count => Array.from({ length: count }, (_, index) => ({ changeRate: index }))
const ratesOf = rows => rows.map(row => row.changeRate)

test('강한 그룹부터 세 줄씩 넘기고 마지막 묶음은 앞 그룹과 겹쳐 채운다', () => {
  assert.deepEqual([0, 1, 2, 3].map(turn => ratesOf(tickerRows(groups(7), turn))), [[6, 5, 4], [3, 2, 1], [2, 1, 0], [6, 5, 4]])
})

test('그룹이 세 개보다 적으면 있는 만큼만 보인다', () => {
  assert.deepEqual(ratesOf(tickerRows(groups(2), 5)), [1, 0])
  assert.deepEqual(tickerRows([], 1), [])
})
