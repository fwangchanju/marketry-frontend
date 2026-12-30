import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toneOf, trendColors } from './trendColors.ts'
import { stockTotals, trendLines } from './trendLines.ts'

const day = (date, groups, indexes = {}) => ({
  date,
  groups: Object.entries(groups).map(([name, value]) => ({ name, value, path: ['반도체', name] })),
  indexes: Object.entries(indexes).map(([name, value]) => ({ name, value })),
})

test('하루 등락률을 이어 붙이고 누적이 높은 순서로 놓는다', () => {
  const { groups, indexes } = trendLines([day('2026-12-01', { 가: 10, 나: 20 }, { 코스피: 1 }), day('2026-12-02', { 가: 10, 나: -10 }, { 코스피: 1 })], 'all')
  assert.deepEqual(groups.map(line => [line.name, line.values.map(value => Number(value.toFixed(2)))]), [['가', [0, 10, 21]], ['나', [0, 20, 8]]])
  assert.deepEqual(indexes[0].values.map(value => Number(value.toFixed(2))), [0, 1, 2.01])
})

test('하루라도 값이 없는 그룹과 지수는 뺀다', () => {
  const { groups, indexes } = trendLines([day('2026-12-01', { 가: 1 }, { 코스피: null }), day('2026-12-02', { 가: 1, 나: 2 }, { 코스피: 1 })], 'all')
  assert.deepEqual(groups.map(line => line.name), ['가'])
  assert.equal(indexes.length, 0)
})

test('상위·하위 보기는 위 10개와 아래 5개만, 모두 보기는 줄이지 않는다', () => {
  const days = [day('2026-12-01', Object.fromEntries(Array.from({ length: 20 }, (_, index) => [`그룹${index}`, index])))]
  const edge = trendLines(days, 'edge')
  assert.deepEqual(edge.groups.map(line => line.name), [19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 4, 3, 2, 1, 0].map(index => `그룹${index}`))
  assert.equal(trendLines(days, 'all').groups.length, 20)
})

test('CALENDAR에서 온 그룹은 상위·하위에 들지 않아도 함께 그린다', () => {
  const days = [day('2026-12-01', Object.fromEntries(Array.from({ length: 20 }, (_, index) => [`그룹${index}`, index])))]
  const names = trendLines(days, 'edge', ['그룹7']).groups.map(line => line.name)
  assert.equal(names.length, 16)
  assert.equal(names[10], '그룹7')
})

test('거래일이 없으면 비어 있다', () => {
  assert.deepEqual(trendLines([], 'all'), { groups: [], indexes: [] })
})

test('같은 계열은 다른 톤이고, 색을 정해 둔 그룹이 먼저 제 색을 갖는다', () => {
  const colors = trendColors([['반도체', 'OSAT'], ['반도체', '메모리'], ['반도체', '전공정 장비'], ['산업재', '원전'], ['AI 인프라', '전력']])
  assert.equal(colors[1], '#d2b48c')
  assert.equal(new Set(colors).size, 5)
  assert.equal(colors[3], '#39fe39')
  assert.equal(colors[4], '#33cc33')
})

test('대분류는 표의 색을 쓰고, 표에 없는 이름도 서로 다른 색이다', () => {
  const colors = trendColors([['반도체'], ['전자 부품'], ['처음 보는 그룹'], ['또 다른 그룹']])
  assert.deepEqual(colors.slice(0, 2), ['#d2b48c', '#b1833f'])
  assert.notEqual(colors[2], colors[3])
  assert.match(toneOf('#808080', 1), /^#[0-9a-f]{6}$/)
})

test('그룹 안 종목의 누적은 많이 오른 순서이고, 하루라도 시세가 없는 종목은 뺀다', () => {
  const stock = (stockCode, changeRate, isRanged = true) => ({ stockCode, stockName: `종목${stockCode}`, changeRate, isRanged })
  const dayOf = (date, items) => ({ date, indexes: [], groups: [{ name: '보안', value: 0, stocks: scope => items.filter(item => scope === 'all' || item.isRanged) }] })
  // B는 첫날 시가총액 범위 밖이었지만 한 달치를 잇고, C는 첫날 시세가 없고, D는 마지막 날 범위 밖이다.
  const days = [dayOf('2026-12-01', [stock('A', 10), stock('B', 20, false), stock('D', 5)]), dayOf('2026-12-02', [stock('A', 10), stock('B', 10), stock('C', 30), stock('D', 5, false)])]
  assert.deepEqual(stockTotals(days, '보안').map(({ name, value }) => [name, Number(value.toFixed(2))]), [['종목B', 32], ['종목A', 21]])
  assert.deepEqual(stockTotals(days, '없는 그룹'), [])
  assert.deepEqual(stockTotals([], '보안'), [])
})
