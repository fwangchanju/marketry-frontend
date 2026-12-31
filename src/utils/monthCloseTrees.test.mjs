import assert from 'node:assert/strict'
import test from 'node:test'
import { monthCloseTrees } from './monthCloseTrees.ts'

const stock = (stockCode, prices, rates, values) => ({ stockCode, stockName: stockCode, currentPrices: prices, changeRates: rates, totalMarketValues: values })

test('한 달 자료를 날짜별 그룹으로 나누고 그날 없던 종목은 뺀다', () => {
  const trees = monthCloseTrees({
    days: [{ date: '2026-12-01', snapshotTime: '2026-12-01T15:35:00' }, { date: '2026-12-02', snapshotTime: '2026-12-02T15:35:00' }],
    sectors: [{
      sectorId: 1, stableKey: null, sectorName: '반도체', isExcluded: false,
      stocks: [stock('A', [10, 11], [1, 0], [100, 110])],
      children: [{ sectorId: 2, stableKey: null, sectorName: '메모리', isExcluded: false, children: [], stocks: [stock('B', [20, null], [-2, null], [200, null])] }],
    }],
  })
  const [first] = trees.get('2026-12-01T15:35:00')
  const [second] = trees.get('2026-12-02T15:35:00')
  assert.equal(first.totalMarketValue, 300)
  assert.deepEqual(first.children[0].items, [{ stockCode: 'B', stockName: 'B', currentPrice: 20, changeRate: -2, totalMarketValue: 200 }])
  // 등락률 0%는 값이 있는 것이라 남는다.
  assert.deepEqual(second.items.map(item => item.changeRate), [0])
  assert.deepEqual(second.children[0].items, [])
  assert.equal(second.totalMarketValue, 110)
})
