import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withAdrLabel } from './adrLabel.ts'
import { createStockMatcher, createTextMatcher } from './stockSearch.ts'

const row = (name, code, alias = null, labels = []) => ({ name, code, alias, labels })
const find = (query, rows, includeAlias = true) => {
  const matcher = createStockMatcher(query, r => ({ name: r.name, code: r.code, alias: includeAlias ? r.alias : null, labels: r.labels }))
  return rows.filter(matcher).map(r => r.name)
}
const rows = [
  row('HD현대', '267250', null, ['금융', '에너지화학', '정유']),
  row('HD현대중공업', '329180', 'HD중공업', ['운송장비/부품', '산업재', '조선']),
  row('삼성전자', '005930', null, ['전기/전자', 'S7']),
  row('빅웨이브로보틱스', '0035S0'),
  row('아모레퍼시픽홀딩스3우C', '00279K'),
  row('SK하이닉스', '000660', '하이닉스'),
]

test('대소문자와 공백을 무시한다', () => {
  assert.deepEqual(find('hd현대', rows), ['HD현대', 'HD현대중공업'])
  assert.deepEqual(find('HD 현대', rows), ['HD현대', 'HD현대중공업'])
})

test('영문이 섞인 종목코드도 대소문자 없이 찾는다', () => {
  assert.deepEqual(find('0035S0', rows), ['빅웨이브로보틱스'])
  assert.deepEqual(find('0035s0', rows), ['빅웨이브로보틱스'])
  assert.deepEqual(find('00279k', rows), ['아모레퍼시픽홀딩스3우C'])
})

test('자음은 초성으로 찾고 영문과 섞어 쳐도 된다', () => {
  assert.deepEqual(find('ㅅㅅㅈㅈ', rows), ['삼성전자'])
  assert.deepEqual(find('hdㅎㄷㅈㄱㅇ', rows), ['HD현대중공업'])
  // '홀딩스'의 초성(ㅎㄷㅅ)에도 맞는다.
  assert.deepEqual(find('ㅎㄷ', rows), ['HD현대', 'HD현대중공업', '아모레퍼시픽홀딩스3우C'])
})

test('약칭은 includeAlias일 때만, 분류명은 항상 찾는다', () => {
  assert.deepEqual(find('하이닉스', rows), ['SK하이닉스'])
  assert.deepEqual(find('중공업', rows, false), ['HD현대중공업'])
  assert.deepEqual(find('HD중공업', rows, false), [])
  assert.deepEqual(find('조선', rows), ['HD현대중공업'])
  assert.deepEqual(find('ㅈㅅ', rows), ['HD현대중공업'])
})

test('쉼표로 이은 여러 검색어는 하나라도 맞는 종목을 모두 찾는다', () => {
  assert.deepEqual(find('삼성전자,000660', rows), ['삼성전자', 'SK하이닉스'])
  assert.deepEqual(find('267250, 329180 ,00279K', rows), ['HD현대', 'HD현대중공업', '아모레퍼시픽홀딩스3우C'])
  assert.deepEqual(find('삼성전자，하이닉스', rows), ['삼성전자', 'SK하이닉스'])
})

test('쉼표 앞뒤 공백·빈 칸·겹치는 결과를 정리한다', () => {
  assert.deepEqual(find('삼성전자,', rows), ['삼성전자'])
  assert.deepEqual(find(',삼성전자,,', rows), ['삼성전자'])
  assert.deepEqual(find('hd현대,HD현대중공업', rows), ['HD현대', 'HD현대중공업'])
})

test('쉼표만 있거나 비어 있으면 전체를 보여 주고, 쉼표가 없으면 이전과 같다', () => {
  assert.equal(find(',', rows).length, rows.length)
  assert.equal(find('', rows).length, rows.length)
  assert.deepEqual(find('HD 현대', rows), ['HD현대', 'HD현대중공업'])
})

test('쉼표로 이은 검색어도 초성으로 찾는다', () => {
  assert.deepEqual(find('ㅅㅅㅈㅈ,ㅎㅇㄴㅅ', rows), ['삼성전자', 'SK하이닉스'])
})

test('ADR로 치면 예탁증서 종목만 나온다', () => {
  const stocks = [{ name: 'Toyota', code: 'TM', isAdr: true }, { name: 'ASML', code: 'ASML', isAdr: false }]
  const names = query => stocks.filter(createStockMatcher(query, r => ({ name: withAdrLabel(r.name, r.isAdr), code: r.code }))).map(r => r.name)
  assert.deepEqual(names('adr'), ['Toyota'])
  assert.deepEqual(names('Toyota (ADR)'), ['Toyota'])
  assert.deepEqual(names('asml'), ['ASML'])
})

test('그룹 이름도 대소문자·공백·가운뎃점을 가리지 않고 초성과 쉼표로 찾는다', () => {
  const groups = ['AI 인프라', '에너지·화학', '반도체', '금융']
  const names = query => groups.filter(createTextMatcher(query))
  assert.deepEqual(names('ai'), ['AI 인프라'])
  assert.deepEqual(names('ai인프라'), ['AI 인프라'])
  assert.deepEqual(names('에너지화학'), ['에너지·화학'])
  assert.deepEqual(names('에너지·화학'), ['에너지·화학'])
  assert.deepEqual(names('ㅂㄷㅊ,금융'), ['반도체', '금융'])
  assert.deepEqual(names('없음'), [])
})
