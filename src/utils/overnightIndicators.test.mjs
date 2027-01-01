import assert from 'node:assert/strict'
import { test } from 'node:test'
import { INDICATOR_GROUPS, changeFrom, chartLabelOf, isBeforeTrading, waitingMessage, kstDateTime, listPrice, nightChart, nightPosition, nightProgress, widestListPrice } from './overnightIndicators.ts'

const night = { start: '2026-12-23T11:00:00Z', end: '2026-12-23T23:00:00Z', regularOpen: '2026-12-23T14:30:00Z', regularClose: '2026-12-23T21:00:00Z' }
const indicator = over => ({ code: 'SP500_FUTURES', price: 110, previousClose: 90, basePrice: 100, endPrice: 110, points: [], ...over })

test('지표는 상품만 네 개이고 나머지 묶음은 다섯 개이며 겹치지 않는다', () => {
  assert.deepEqual(INDICATOR_GROUPS.map(group => [group.title, group.items.length]), [['미국 시장', 5], ['반도체', 5], ['환율·금리', 5], ['상품', 4]])
  assert.equal(new Set(INDICATOR_GROUPS.flatMap(group => group.items).map(label => label.code)).size, 19)
})

test('묶음은 목록의 첫 지표로 시작하고 고른 지표로 바뀐다', () => {
  assert.deepEqual(INDICATOR_GROUPS.map(group => chartLabelOf(group, null).code), ['SP500_FUTURES', 'SOXX', 'DOLLAR_INDEX', 'WTI_FUTURES'])
  const group = INDICATOR_GROUPS.find(item => item.title === '반도체')
  assert.equal(chartLabelOf(group, 'MICRON').code, 'MICRON')
})

test('등락은 기준 값에서 계산하고 부호를 붙인다', () => {
  assert.deepEqual(changeFrom(7442.25, 7383.5, 2), { amount: '+58.75', rate: '+0.80%', direction: 1 })
  assert.deepEqual(changeFrom(81.39, 84.34, 2), { amount: '-2.95', rate: '-3.50%', direction: -1 })
})

test('변화가 0이면 부호가 없고, 기준 값이 없으면 등락도 없다', () => {
  assert.deepEqual(changeFrom(100, 100, 2), { amount: '0.00', rate: '0.00%', direction: 0 })
  assert.equal(changeFrom(100, null, 2), null)
  assert.equal(changeFrom(null, 100, 2), null)
})

test('정규장 시각은 밤 12시간 안의 자리로 바뀐다', () => {
  assert.equal(nightPosition(night.start, night), 0)
  assert.equal(nightPosition(night.end, night), 100)
  assert.ok(Math.abs(nightPosition(night.regularOpen, night) - 29.17) < 0.01)
})

test('첫 거래가 20시 무렵이면 선이 20시 값에서 시작한다', () => {
  const chart = nightChart(indicator({ points: [{ time: '2026-12-23T11:05:00Z', price: 105 }, { time: '2026-12-23T11:10:00Z', price: 110 }] }), night)
  assert.equal(chart.baseY, 98)
  assert.ok(chart.line.startsWith('M0.00 98L'))
})

test('늦게 열리는 지표는 첫 거래부터 그리고, 오래 비면 선을 끊는다', () => {
  const chart = nightChart(indicator({ points: [{ time: '2026-12-23T14:00:00Z', price: 105 }, { time: '2026-12-23T14:05:00Z', price: 106 }, { time: '2026-12-23T17:00:00Z', price: 110 }] }), night)
  assert.ok(chart.line.startsWith('M25.00 '))
  assert.equal(chart.line.split('M').length - 1, 2)
})

test('20시 값이 없는 밤은 전일 종가로 색만 나누고, 거래가 없으면 그리지 않는다', () => {
  const points = [{ time: '2026-12-23T14:35:00Z', price: 95 }]
  assert.equal(nightChart(indicator({ basePrice: null, points }), night).baseY, 98)
  assert.equal(nightChart(indicator({}), night), null)
})

const labelOf = code => INDICATOR_GROUPS.flatMap(group => group.items.map(label => [group, label])).find(([, label]) => label.code === code)
const listed = (code, value) => {
  const [group, label] = labelOf(code)
  return listPrice(value, label, group)
}

test('세 자리 지표가 많은 묶음은 모두 세 자리로 적고 마지막 자리를 따로 준다', () => {
  assert.deepEqual(listed('USD_KRW', 1338.76), { main: '1,338.76', tail: '0', isTailOutside: false })
  assert.deepEqual(listed('USD_EUR', 0.9366), { main: '0.93', tail: '7', isTailOutside: false })
})

test('세 자리 지표가 적은 묶음은 그 지표만 끝선 밖에 마지막 자리를 단다', () => {
  assert.deepEqual(listed('GOLD_FUTURES', 3635.5), { main: '3,635.50', tail: null, isTailOutside: false })
  assert.deepEqual(listed('SILVER_FUTURES', 41.685), { main: '41.68', tail: '5', isTailOutside: true })
  assert.deepEqual(listed('DOW_FUTURES', 50268), { main: '50,268.00', tail: null, isTailOutside: false })
})

test('현재 값 칸의 폭은 묶음에서 가장 긴 값이 정하고, 받은 값이 없으면 없다', () => {
  const [group] = INDICATOR_GROUPS
  const indicators = [indicator({ price: 7493.5 }), indicator({ code: 'DOW_FUTURES', price: 50874 }), indicator({ code: 'VIX', price: 14.82 }), indicator({ code: 'USD_KRW', price: 123456.78 })]
  assert.equal(widestListPrice(group, indicators).main, '50,874.00')
  assert.equal(widestListPrice(group, []), null)
})

test('밤 동안에는 가장 늦게 받은 값의 시각까지, 08시가 지나면 끝까지 찬다', () => {
  const indicators = [indicator({ points: [{ time: '2026-12-23T16:00:00Z', price: 1 }] }), indicator({ points: [{ time: '2026-12-23T17:00:00Z', price: 1 }] }), indicator({ points: [] })]
  assert.deepEqual(nightProgress(indicators, night, Date.parse('2026-12-23T17:04:00Z')), { position: 50, time: '2026-12-23T17:00:00.000Z' })
  const live = [indicator({ points: [{ time: '2026-12-23T17:03:57Z', price: 1 }] })]
  assert.deepEqual(nightProgress(live, night, Date.parse('2026-12-23T17:04:00Z')), { position: 50, time: '2026-12-23T17:00:00.000Z' })
  assert.deepEqual(nightProgress(indicators, night, Date.parse('2026-12-23T23:00:00Z')), { position: 100, time: night.end })
})

test('거래 시작 전은 정규장이 끝나기 전까지 거래가 없는 지표뿐이다', () => {
  const empty = indicator({ points: [] })
  assert.equal(isBeforeTrading(empty, night, { time: '2026-12-23T12:00:00Z' }), true)
  assert.equal(isBeforeTrading(empty, night, { time: night.end }), false)
  assert.equal(isBeforeTrading(indicator({ points: [{ time: '2026-12-23T11:05:00Z', price: 1 }] }), night, { time: '2026-12-23T12:00:00Z' }), false)
})

test('10년물 금리는 값을 받기 시작하는 시각을 적고 서머타임에는 한 시간 빠르다', () => {
  assert.equal(waitingMessage('US_TREASURY_10Y', { ...night, regularOpen: '2026-12-28T14:30:00Z' }), '22:20부터 데이터 제공')
  assert.equal(waitingMessage('US_TREASURY_10Y', { ...night, regularOpen: '2026-07-01T13:30:00Z' }), '21:20부터 데이터 제공')
  assert.equal(waitingMessage('VIX', night), '거래 시작 전')
})

test('막대 양 끝은 한국 날짜와 요일, 시각이다', () => {
  assert.deepEqual(kstDateTime(night.start), { date: '2026-12-23 (수)', shortDate: '12/23 (수)', clock: '20:00' })
  assert.deepEqual(kstDateTime(night.end), { date: '2026-12-24 (목)', shortDate: '12/24 (목)', clock: '08:00' })
})
