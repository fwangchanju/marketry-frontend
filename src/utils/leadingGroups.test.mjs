import assert from 'node:assert/strict'
import test from 'node:test'
import { calendarRows, leadingGroups } from './leadingGroups.ts'

const item = (changeRate, totalMarketValue = 1) => ({ changeRate, totalMarketValue, marketValueTier: '대형주' })
const node = (sectorId, sectorName, items) => ({ sectorId, sectorName, items, children: [] })

test('등락률이 높은 그룹 세 개를 고르고 업종이 아닌 그룹과 제외한 그룹은 뺀다', () => {
  const tree = [node(1, '반도체', [item(1)]), node(2, '로봇', [item(3)]), node(3, '거래 정지', [item(9)]), node(7, '미분류', [item(7)]), node(4, '배터리', [item(8)]), node(5, '금융', [item(-1)]), node(6, '운송', [item(2)])]
  assert.deepEqual(leadingGroups(tree, new Set([4]), new Set(), false).map(group => group.name), ['로봇', '운송', '반도체'])
})

test('평균 방식에 따라 값이 다르다', () => {
  const tree = [node(1, '반도체', [item(1, 3), item(5, 1)])]
  assert.equal(leadingGroups(tree, new Set(), new Set(), false)[0].value, 2)
  assert.equal(leadingGroups(tree, new Set(), new Set(), true)[0].value, 3)
})

test('월~금 칸만 만들고 평일이 없는 주는 두지 않는다', () => {
  const december = calendarRows('2026-12', 5)
  assert.equal(december.length, 5)
  assert.deepEqual(december[0], [null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])
  assert.deepEqual(december[4], ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null])
  // 2026년 8월 1일은 토요일이라 첫 줄이 3일부터다.
  assert.equal(calendarRows('2026-08', 5)[0][0], '2026-08-03')
  // 2027년 1월 31일은 일요일이다.
  assert.equal(calendarRows('2027-01', 5).at(-1)[4], '2027-01-29')
})

test('일곱 칸이면 일요일이 맨 앞이다', () => {
  const december = calendarRows('2026-12', 7)
  assert.deepEqual(december[0], [null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
  assert.equal(december[1][0], '2026-12-06')
  // 2026년 8월은 토요일에 시작해 월요일에 끝나 여섯 줄이다.
  const august = calendarRows('2026-08', 7)
  assert.equal(august.length, 6)
  assert.deepEqual(august[5].slice(0, 3), ['2026-08-30', '2026-08-31', null])
})
