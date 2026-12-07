import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deleteModeParam, mineModeReturnPath, modeParam, withMineMode } from './modeParam.ts'

const mineRequested = search => ['MINE', 'MYMAP'].includes(modeParam(new URLSearchParams(search)))
const withoutMode = search => { const rest = deleteModeParam(new URLSearchParams(search)).toString(); return rest ? `?${rest}` : '' }

test('로그인 뒤 돌아올 주소에 mode=MINE을 붙이고 옛 sheet 값은 지운다', () => {
  assert.equal(mineModeReturnPath('/map/korea'), '/map/korea?mode=MINE')
  assert.equal(mineModeReturnPath('/summary', '?map&market=KOSPI', '#top'), '/summary?map=&market=KOSPI&mode=MINE#top')
  assert.equal(mineModeReturnPath('/stock/korea', '?sheet=KRX'), '/stock/korea?mode=MINE')
})

test('새 주소(mode)와 옛 주소(sheet) 모두 Mode로 읽는다', () => {
  assert.equal(mineRequested('?mode=MINE'), true)
  assert.equal(mineRequested('?mode=mine'), true)
  assert.equal(mineRequested('?sheet=MINE'), true)
  assert.equal(mineRequested('?sheet=MYMAP'), true)
  assert.equal(mineRequested('?mode=KRX'), false)
  assert.equal(modeParam(new URLSearchParams('?mode=marketry')), 'MARKETRY')
  assert.equal(modeParam(new URLSearchParams('?sheet=nxt')), 'NXT')
})

test('옛 ?mode=stock은 Mode가 아니라서 읽지도 지우지도 않는다', () => {
  assert.equal(modeParam(new URLSearchParams('?mode=stock')), null)
  assert.equal(modeParam(new URLSearchParams('?mode=stock&sheet=MINE')), 'MINE')
  assert.equal(deleteModeParam(new URLSearchParams('?mode=stock&sheet=MINE')).toString(), 'mode=stock')
  assert.equal(withoutMode('?mode=stock'), '?mode=stock')
})

test('Mode 값을 지우면 다른 주소 값은 남는다', () => {
  assert.equal(withoutMode('?mode=MINE'), '')
  assert.equal(withoutMode('?sheet=MINE'), '')
  assert.equal(withoutMode('?market=KOSPI&mode=MINE'), '?market=KOSPI')
  assert.equal(withMineMode('/sector/japan'), '/sector/japan?mode=MINE')
})

test('주소의 Mode 값은 로그인 확인이 끝난 뒤에 처리하고, 세 시장이 같은 훅을 쓴다', async () => {
  const { readFile } = await import('node:fs/promises')
  const read = path => readFile(new URL(path, import.meta.url), 'utf8')
  const hook = await read('../hooks/useModeSelection.ts')
  assert.match(hook, /if \(!urlMode \|\| isSessionLoading\) return/)
  for (const path of ['../markets/KoreaSheet.tsx', '../markets/useKoreaSettings.ts', '../markets/useSnapshotTaxonomy.ts']) {
    const source = await read(path)
    assert.match(source, /useModeSelection\(/, path)
    assert.doesNotMatch(source, /modeParam\(|deleteModeParam|useTaxonomySelection\(/, `${path}는 주소·저장값을 직접 다루지 않는다`)
  }
})
