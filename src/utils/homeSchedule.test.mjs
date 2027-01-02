import assert from 'node:assert/strict'
import { test } from 'node:test'
import { homeSchedule, homeScheduleRange } from './homeSchedule.ts'

const event = (kind, country, date, koreaTime, title, extra = {}) => ({ id: `${kind}:${date}`, kind, title, detail: null, country, date, koreaTime, cancelled: false, value: null, previousValue: null, shownUntil: null, ...extra })
const rowOf = item => `${item.isFirstOfDay ? item.dateLabel : ''}|${item.flag} ${item.time} ${item.title}`
const titlesOf = events => homeSchedule('2027-01-01', events).map(item => item.title)

test('지난 두 주부터 앞으로 한 달을 묻는다', () => {
  assert.deepEqual(homeScheduleRange('2026-12-31'), { from: '2026-12-17', to: '2027-01-30' })
})

test('시각이 있는 일정은 한국 시각의 날짜에 적고, 시각이 없는 일정을 맨 아래에 둔다. 날짜는 그날 첫 줄에만 적는다', () => {
  const rows = homeSchedule('2027-11-25', [
    event('pce', '미국', '2027-11-27', '2027-11-27T22:30:00+09:00', 'PCE'),
    event('earlyClose', '미국', '2027-11-26', '2027-11-27T03:00:00+09:00', '추수감사절 다음 날 (조기 폐장)'),
    event('closed', '미국', '2027-11-25', '2027-11-25T23:30:00+09:00', '추수감사절'),
    event('export', '한국', '2027-11-27', null, '수출입'),
  ])
  assert.deepEqual(rows.map(rowOf), ['11/25 (목)|US 23:30 휴장 (추수감사절)', '11/27 (토)|US 03:00 추수감사절 다음 날 (조기 폐장)', '|US 22:30 PCE', '|KR null 수출입'])
})

test('문구는 캘린더와 같고 취소된 일정은 뺀다', () => {
  assert.deepEqual(titlesOf([
    event('closed', '일본', '2027-01-11', null, '성인의 날'),
    event('closed', '미국', '2027-01-12', null, '거래 휴장 (결제만)'),
    event('closed', '한국', '2027-01-13', null, '휴장'),
    event('closed', '일본', '2027-01-13', null, '연말연시 휴장'),
    event('export', '한국', '2027-01-13', null, '수출입', { detail: '1~10일 추정' }),
    event('ecb', '유럽', '2027-01-14', '2027-01-14T22:15:00+09:00', 'ECB', { cancelled: true }),
  ]), ['휴장 (성인의 날)', '휴장 (결제만)', '휴장', '수출입 (1~10일 추정)', '휴장 (연말연시)'])
})

test('사흘 일정은 모두 적고, 모자라면 그 뒤 일정으로 일곱 줄까지 채운다', () => {
  const many = (date, count) => Array.from({ length: count }, (_, index) => event('pce', '미국', date, `${date}T1${index}:00:00+09:00`, `${date}-${index}`, { id: `${date}-${index}` }))
  assert.equal(titlesOf([...many('2027-01-03', 9), ...many('2027-01-04', 2)]).length, 9)
  assert.equal(titlesOf([...many('2027-01-03', 2), ...many('2027-01-04', 9)]).length, 7)
})

test('같은 날 여러 국가가 쉬면 사이트의 국가 순서로 적는다', () => {
  const rows = homeSchedule('2027-02-09', ['중국', '대만', '한국'].map(country => event('closed', country, '2027-02-09', null, '춘절')))
  assert.deepEqual(rows.map(item => item.flag), ['KR', 'TW', 'CN'])
})

test('금리 결정은 국가와 상관없이 같은 이름으로 적는다', () => {
  const rows = homeSchedule('2027-01-01', [
    event('bok', '한국', '2027-01-14', '2027-01-14T09:45:00+09:00', '금통위'),
    event('fomc', '미국', '2027-01-27', '2027-01-28T04:00:00+09:00', 'FOMC'),
  ])
  assert.deepEqual(rows.map(rowOf), ['01/14 (목)|KR 09:45 금리 결정', '01/28 (목)|US 04:00 금리 결정'])
})

test('금리 결정은 발표 전에 현재 금리만, 발표 뒤에는 새 금리와 이전 금리를 적는다', () => {
  assert.deepEqual(titlesOf([
    event('fomc', '미국', '2027-01-27', '2027-01-28T04:00:00+09:00', 'FOMC', { previousValue: 4.25 }),
    event('ecb', '유럽', '2027-02-04', '2027-02-04T22:15:00+09:00', 'ECB', { value: 2.5, previousValue: 2.75 }),
  ]), ['금리 결정 (현재 4.25%)', '금리 결정 2.50% (이전 2.75%)'])
})

test('지표는 발표 전에 전월만, 발표 뒤에는 새 숫자와 전월을 적는다', () => {
  assert.deepEqual(titlesOf([
    event('cpi', '미국', '2027-01-13', '2027-01-13T22:30:00+09:00', 'CPI', { previousValue: 2.7 }),
    event('ppi', '미국', '2027-01-14', '2027-01-14T22:30:00+09:00', 'PPI', { value: 3, previousValue: 3.1 }),
    event('jobs', '미국', '2027-01-15', '2027-01-15T22:30:00+09:00', '고용보고서', { value: 120, previousValue: -6 }),
    event('cpi', '미국', '2027-01-16', '2027-01-16T22:30:00+09:00', 'CPI'),
  ]), ['CPI (전월 2.7%)', 'PPI 3.0% (전월 3.1%)', '고용보고서 +12만 명 (전월 -0.6만 명)', 'CPI'])
})

test('지난 발표는 남겨 둘 날까지 보이고 다른 지난 일정은 빠진다', () => {
  const events = [
    event('jobs', '미국', '2027-01-08', '2027-01-08T22:30:00+09:00', '고용보고서', { shownUntil: '2027-01-11' }),
    event('closed', '미국', '2027-01-08', '2027-01-08T23:30:00+09:00', '휴장'),
  ]
  assert.deepEqual(homeSchedule('2027-01-11', events).map(item => item.title), ['고용보고서'])
  assert.deepEqual(homeSchedule('2027-01-12', events), [])
})
