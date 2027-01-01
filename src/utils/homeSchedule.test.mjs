import assert from 'node:assert/strict'
import { test } from 'node:test'
import { homeSchedule } from './homeSchedule.ts'

const trading = (date, open) => [date, { date, status: 'TRADING_DAY', preMarket: null, regularMarket: { startTime: `${date}T${open}:00`, endTime: `${date}T15:30:00` }, afterMarket: null, nxtOnlyWindows: [] }]
const listOf = days => days.map(day => [day.label, day.date, ...day.events.map(event => `${event.market} ${event.time} ${event.title}`)])

test('주말은 적지 않고 새해 첫 거래일의 지연 개장을 적는다', () => {
  assert.deepEqual(listOf(homeSchedule('2027-01-02', new Map([trading('2027-01-04', '10:00')]))), [
    ['오늘', '2027-01-02'], ['내일', '2027-01-03'], ['모레', '2027-01-04', 'KOREA 10:00 증시 지연 개장'],
  ])
})

test('평소처럼 여는 날은 적지 않고, 받은 시간표의 한국 휴장도 적는다', () => {
  const days = homeSchedule('2027-01-18', new Map([trading('2027-01-18', '09:00'), ['2027-01-19', { date: '2027-01-19', status: 'HOLIDAY', regularMarket: null }]]))
  assert.deepEqual(listOf(days), [['오늘', '2027-01-18', 'USA null 증시 휴장'], ['내일', '2027-01-19', 'KOREA null 증시 휴장'], ['모레', '2027-01-20']])
})

test('미국 조기 폐장은 한국 시각으로 다음 날 새벽이다', () => {
  const [, friday, saturday] = homeSchedule('2027-11-25', new Map())
  assert.deepEqual(friday.events, [])
  assert.deepEqual(saturday.events, [{ market: 'USA', time: '03:00', title: '증시 조기 폐장' }])
})
