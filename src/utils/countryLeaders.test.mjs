import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countryLeaders, leaderBarMax } from './countryLeaders.ts'

const stock = (stockName, changeRate) => ({ stockCode: stockName, stockName, changeRate })
const cell = (name, value, stocks = []) => ({ name, value, stocks })

test('상승은 많이 오른 순서, 하락은 많이 내린 순서로 고른다', () => {
  const cells = [cell('금융', 1, [stock('가', 2), stock('나', -3), stock('다', 5), stock('라', 1), stock('마', 4), stock('바', null)]), cell('반도체', 3), cell('운송', -2, [stock('사', -1), stock('아', -4), stock('자', 6)])]
  const up = countryLeaders(cells, 'up')
  assert.deepEqual(up.map(group => group.name), ['반도체', '금융'])
  assert.deepEqual(up[1].stocks.map(item => item.stock.stockName), ['다', '마', '가'])
  const down = countryLeaders(cells, 'down')
  assert.deepEqual(down.map(group => [group.name, group.stocks.map(item => item.stock.stockName)]), [['운송', ['아', '사']]])
})

test('0.0%로 적히는 값과 업종이 아닌 그룹은 빼고 다섯 그룹까지만 둔다', () => {
  assert.deepEqual(countryLeaders([cell('금융', 0.04), cell('미분류', 9), cell('운송', -0.04)], 'up'), [])
  assert.equal(countryLeaders(Array.from({ length: 8 }, (_, index) => cell(`그룹${index}`, index + 1)), 'up').length, 5)
})

test('막대는 그 국가에서 보이는 가장 큰 등락폭에 맞추고 1보다 작아지지 않는다', () => {
  assert.equal(leaderBarMax(countryLeaders([cell('금융', -2, [stock('가', -7), stock('나', 9)])], 'down')), 7)
  assert.equal(leaderBarMax(countryLeaders([cell('금융', 0.3)], 'up')), 1)
  assert.equal(leaderBarMax([]), 1)
})
