import assert from 'node:assert/strict'
import test from 'node:test'
import { calendarRows, groupRates, groupRatesByDepth, leadingGroups, monthTotals, ratesOnlyTree } from './leadingGroups.ts'

const item = (changeRate, totalMarketValue = 1) => ({ changeRate, totalMarketValue, marketValueTier: '대형주' })
const node = (sectorId, sectorName, items) => ({ sectorId, sectorName, items, children: [] })

test('등락률이 높은 그룹 세 개를 고르고 업종이 아닌 그룹과 제외한 그룹은 뺀다', () => {
  const tree = [node(1, '반도체', [item(1)]), node(2, '로봇', [item(3)]), node(3, '거래 정지', [item(9)]), node(7, '미분류', [item(7)]), node(4, '배터리', [item(8)]), node(5, '금융', [item(-1)]), node(6, '운송', [item(2)])]
  assert.deepEqual(leadingGroups(groupRates(tree, new Set([4]), new Set(), false), 'up').map(group => group.name), ['로봇', '운송', '반도체'])
})

test('평균 방식에 따라 값이 다르다', () => {
  const tree = [node(1, '반도체', [item(1, 3), item(5, 1)])]
  assert.equal(groupRates(tree, new Set(), new Set(), false)[0].value, 2)
  assert.equal(groupRates(tree, new Set(), new Set(), true)[0].value, 3)
})

test('월~금 칸만 만들고 평일이 없는 주는 두지 않는다', () => {
  const december = calendarRows('2026-12')
  assert.equal(december.length, 5)
  assert.deepEqual(december[0], [null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])
  assert.deepEqual(december[4], ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null])
  // 2026년 8월 1일은 토요일이라 첫 줄이 3일부터다.
  assert.equal(calendarRows('2026-08')[0][0], '2026-08-03')
  // 2027년 1월 31일은 일요일이다.
  assert.equal(calendarRows('2027-01').at(-1)[4], '2027-01-29')
})

test('하락은 가장 많이 내린 그룹이 맨 앞이다', () => {
  const rates = [['로봇', 3], ['운송', 1], ['금융', 0.4], ['소재', -2], ['반도체', -5]].map(([name, value]) => ({ name, value }))
  assert.deepEqual(leadingGroups(rates, 'down').map(group => group.name), ['반도체', '소재', '금융'])
  assert.deepEqual(leadingGroups(rates, 'up').map(group => group.name), ['로봇', '운송', '금융'])
})

test('단계마다 그 단계의 그룹을 고르고, 하위가 없으면 위 그룹이 남으며 업종이 아닌 그룹은 하위까지 뺀다', () => {
  const memory = { ...node(11, '메모리', []), children: [node(111, 'HBM', [item(9)]), node(112, 'NAND', [item(5)])] }
  const tree = [
    { ...node(1, '반도체', []), children: [memory, node(12, '장비', [item(1)])] },
    node(2, '로봇', [item(3)]),
    { ...node(3, '거래 정지', []), children: [node(31, '정지 하위', [item(20)])] },
  ]
  assert.deepEqual(groupRatesByDepth(tree, new Set(), new Set(), false).map(rates => rates.map(rate => rate.name)), [
    ['반도체', '로봇'], ['메모리', '로봇', '장비'], ['HBM', 'NAND', '로봇', '장비'],
  ])
})

test('월간 누적은 하루 등락률을 이어 붙이고, 빠진 날이 있는 그룹은 견주지 않는다', () => {
  const day = rates => Object.entries(rates).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  const days = [day({ 로봇: 10, 운송: 3, 금융: 2, 소재: 1, 신설: 50 }), day({ 로봇: 10, 운송: -5, 금융: 2, 소재: 1 })]
  const up = monthTotals(days, 'up')
  assert.deepEqual(up.map(({ name, value, leadingDays }) => [name, Number(value.toFixed(2)), leadingDays]), [['로봇', 21, 2], ['금융', 4.04, 1], ['소재', 2.01, 1]])
  assert.equal(monthTotals(days, 'down')[0].name, '운송')
  assert.deepEqual(monthTotals([], 'up'), [])
})

test('월간 누적은 오른 그룹과 내린 그룹을 나누고 지수를 제 순서에 끼운다', () => {
  const days = [[{ name: '로봇', value: 10 }, { name: '금융', value: 1 }, { name: '운송', value: -3 }], [{ name: '로봇', value: 10 }, { name: '금융', value: 1 }, { name: '운송', value: -1 }]]
  const indexDays = [[{ name: '코스피', value: 2 }, { name: '코스닥', value: 1 }], [{ name: '코스피', value: 3 }, { name: '코스닥', value: null }]]
  assert.deepEqual(monthTotals(days, 'up', indexDays).map(({ name, leadingDays }) => [name, leadingDays]), [['로봇', 2], ['코스피', null], ['금융', 2]])
  // 지수는 올랐어도 하락 쪽에 기준으로 남는다.
  assert.deepEqual(monthTotals(days, 'down', indexDays).map(({ name }) => name), ['운송', '코스피'])
  const many = [Array.from({ length: 12 }, (_, index) => ({ name: `그룹${index}`, value: 20 - index }))]
  const withIndex = monthTotals(many, 'up', [[{ name: '코스피', value: 1 }]])
  assert.deepEqual(monthTotals([[{ name: '보합', value: -0.04 }]], 'down'), [])
  assert.equal(withIndex.length, 11)
  assert.equal(withIndex.at(-1).name, '코스피')
})

test('등락률 값만 남긴 지도로 계산해도 결과가 같다', () => {
  const tree = [{ ...node(1, '반도체', [{ ...item(2, 3), stockCode: 'A', stockName: '가', currentPrice: 100, lastPrice: 97 }]), children: [node(11, '메모리', [{ ...item(8), stockName: '나' }])] }, node(2, '로봇', [item(3)])]
  const slim = ratesOnlyTree(tree)
  assert.equal('lastPrice' in slim[0].items[0], false)
  assert.equal(slim[0].items[0].currentPrice, 100)
  assert.equal(slim[0].items[0].stockName, '가')
  const ratesOf = nodes => groupRatesByDepth(nodes, new Set([2]), new Set(), false).map(groups => groups.map(({ name, value, path }) => ({ name, value, path })))
  assert.deepEqual(ratesOf(slim), ratesOf(tree))
})

test('달력 옆 순위는 개수를 넘기면 10개보다 많이 적는다', () => {
  const rates = Array.from({ length: 14 }, (_, index) => ({ name: `그룹${index}`, value: index + 1 }))
  assert.equal(monthTotals([rates], 'up').length, 10)
  assert.equal(monthTotals([rates], 'up', [], Infinity).length, 14)
})
