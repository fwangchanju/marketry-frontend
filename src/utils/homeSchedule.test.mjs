import assert from 'node:assert/strict'
import { test } from 'node:test'
import { homeSchedule, homeScheduleRange } from './homeSchedule.ts'

const event = (kind, country, date, koreaTime, title, extra = {}) => ({ id: `${kind}:${date}`, kind, title, detail: null, country, date, koreaTime, cancelled: false, ...extra })
const listOf = days => days.map(day => [day.label, day.date, ...day.events.map(item => `${item.flag} ${item.time} ${item.title}`)])

test('오늘부터 사흘을 묻는다', () => {
  assert.deepEqual(homeScheduleRange('2026-12-31'), { from: '2026-12-31', to: '2027-01-02' })
})

test('시각이 있는 일정은 한국 시각의 날짜에 적고, 하루 내내인 일정을 앞에 둔다', () => {
  const days = homeSchedule('2027-11-25', [
    event('pce', '미국', '2027-11-27', '2027-11-27T22:30:00+09:00', 'PCE'),
    event('earlyClose', '미국', '2027-11-26', '2027-11-27T03:00:00+09:00', '추수감사절 다음 날 (조기 폐장)'),
    event('closed', '미국', '2027-11-25', null, '추수감사절'),
    event('closed', '중국', '2027-11-27', null, '휴장'),
  ])
  assert.deepEqual(listOf(days), [
    ['오늘', '2027-11-25', 'US null 증시 휴장'], ['내일', '2027-11-26'], ['모레', '2027-11-27', 'CN null 증시 휴장', 'US 03:00 추수감사절 다음 날 (조기 폐장)', 'US 22:30 PCE'],
  ])
})

test('설명이 있으면 제목 뒤에 붙이고 취소된 일정은 뺀다', () => {
  const [today] = homeSchedule('2027-02-01', [
    event('export', '한국', '2027-02-01', null, '수출입', { detail: '전월 잠정' }),
    event('ecb', '유럽', '2027-02-01', '2027-02-01T22:15:00+09:00', 'ECB', { cancelled: true }),
  ])
  assert.deepEqual(today.events.map(item => item.title), ['수출입 전월 잠정'])
})

test('같은 날 여러 국가가 쉬면 사이트의 국가 순서로 적는다', () => {
  const [today] = homeSchedule('2027-02-09', ['중국', '대만', '한국'].map(country => event('closed', country, '2027-02-09', null, '춘절')))
  assert.deepEqual(today.events.map(item => item.flag), ['KR', 'TW', 'CN'])
})
