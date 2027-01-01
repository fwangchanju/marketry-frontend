import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groupStocks, nextGroupSort, sortGroupStocks } from './chartGroupStocks.ts'

const item = (stockCode, currentMarketValue, changeRate) => ({ stockCode, stockName: stockCode, totalMarketValue: 1, currentMarketValue, changeRate })
const node = (sectorName, items, children = []) => ({ sectorName, items, children })
const tree = [
  node('반도체', [item('가', 10, 1)], [node('메모리', [item('나', 30, -2)], [node('SK 그룹', [item('다', 20, 3)])]), node('팹리스', [item('라', 5, 3)])]),
  node('금융', [item('마', 99, 9)]),
]
const codes = stocks => stocks.map(stock => stock.code)
const DEFAULT = { key: 'marketValue', direction: 'desc' }

test('고른 단계와 그 아래 분류의 종목만 모은다', () => {
  assert.deepEqual(codes(groupStocks(tree, ['반도체'])), ['가', '나', '다', '라'])
  assert.deepEqual(codes(groupStocks(tree, ['반도체', '메모리'])), ['나', '다'])
  assert.deepEqual(groupStocks(tree, ['반도체', '메모리'])[1].sectorPath, ['반도체', '메모리', 'SK 그룹'])
  assert.deepEqual(groupStocks(tree, ['반도체', '없는 그룹']), [])
  assert.deepEqual(groupStocks(tree, []), [])
})

test('머리글 칸마다 정렬하고, 값이 같으면 시가총액이 큰 종목이 먼저다', () => {
  const stocks = groupStocks(tree, ['반도체'])
  assert.deepEqual(codes(sortGroupStocks(stocks, DEFAULT)), ['나', '다', '가', '라'])
  assert.deepEqual(codes(sortGroupStocks(stocks, { key: 'changeRate', direction: 'desc' })), ['다', '라', '가', '나'])
  assert.deepEqual(codes(sortGroupStocks(stocks, { key: 'name', direction: 'desc' })), ['라', '다', '나', '가'])
})

test('머리글을 다시 누르면 방향이 뒤집히고, 다른 칸은 이름 가나다순·숫자 큰 순으로 시작한다', () => {
  const rate = nextGroupSort(DEFAULT, 'changeRate')
  assert.deepEqual(rate, { key: 'changeRate', direction: 'desc' })
  assert.deepEqual(nextGroupSort(rate, 'changeRate'), { key: 'changeRate', direction: 'asc' })
  assert.deepEqual(nextGroupSort(rate, 'name'), { key: 'name', direction: 'asc' })
})
