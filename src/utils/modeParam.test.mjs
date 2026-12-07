import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deleteModeParam, hasMineModeRequest, mineModeReturnPath, modeParam, withMineMode, withoutModeParam } from './modeParam.ts'

test('로그인 뒤 돌아올 주소에 mode=MINE을 붙이고 옛 sheet 값은 지운다', () => {
  assert.equal(mineModeReturnPath('/map/korea'), '/map/korea?mode=MINE')
  assert.equal(mineModeReturnPath('/summary', '?map&market=KOSPI', '#top'), '/summary?map=&market=KOSPI&mode=MINE#top')
  assert.equal(mineModeReturnPath('/stock/korea', '?sheet=KRX'), '/stock/korea?mode=MINE')
})

test('새 주소(mode)와 옛 주소(sheet) 모두 Mode로 읽는다', () => {
  assert.equal(hasMineModeRequest('?mode=MINE'), true)
  assert.equal(hasMineModeRequest('?mode=mine'), true)
  assert.equal(hasMineModeRequest('?sheet=MINE'), true)
  assert.equal(hasMineModeRequest('?sheet=MYMAP'), true)
  assert.equal(hasMineModeRequest('?mode=KRX'), false)
  assert.equal(modeParam(new URLSearchParams('?mode=marketry')), 'MARKETRY')
  assert.equal(modeParam(new URLSearchParams('?sheet=nxt')), 'NXT')
})

test('옛 ?mode=stock은 Mode가 아니라서 읽지도 지우지도 않는다', () => {
  assert.equal(modeParam(new URLSearchParams('?mode=stock')), null)
  assert.equal(modeParam(new URLSearchParams('?mode=stock&sheet=MINE')), 'MINE')
  assert.equal(deleteModeParam(new URLSearchParams('?mode=stock&sheet=MINE')).toString(), 'mode=stock')
  assert.equal(withoutModeParam('?mode=stock'), '?mode=stock')
})

test('Mode 값을 지우면 다른 주소 값은 남는다', () => {
  assert.equal(withoutModeParam('?mode=MINE'), '')
  assert.equal(withoutModeParam('?sheet=MINE'), '')
  assert.equal(withoutModeParam('?market=KOSPI&mode=MINE'), '?market=KOSPI')
  assert.equal(withMineMode('/sector/japan'), '/sector/japan?mode=MINE')
})

test('주소의 Mode 값은 로그인 확인이 끝난 뒤에 처리한다(확인 전에는 저장이 막혀 옛 선택으로 되돌아감)', async () => {
  const { readFile } = await import('node:fs/promises')
  const snapshot = await readFile(new URL('../markets/useSnapshotTaxonomy.ts', import.meta.url), 'utf8')
  const korea = await readFile(new URL('../markets/KoreaSheet.tsx', import.meta.url), 'utf8')
  assert.match(snapshot, /if \(urlChoice === null \|\| isSessionLoading\) return/)
  assert.match(korea, /if \(!urlTaxonomy\) return\n(?:\s*\/\/.*\n)*\s*if \(isSessionLoading\) return/)
})
