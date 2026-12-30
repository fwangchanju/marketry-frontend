import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toneOf, trendColors } from './trendColors.ts'
import { trendLines } from './trendLines.ts'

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
