import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { appVersionOf, withAppVersion } from '../../scripts/generate-search-pages.mjs'
import { claimReload, holdReload, IDLE_MS, isIdleReloadDue, isReloadHeld, parseVersion } from './autoReload.ts'

const due = { now: IDLE_MS, lastInputAt: 0, readyAt: 0, isVisible: true, isHeld: false }

test('1분 동안 입력이 없고 미룰 일이 없을 때만 새로고침한다', () => {
  assert.equal(isIdleReloadDue(due), true)
  assert.equal(isIdleReloadDue({ ...due, lastInputAt: 1 }), false)
  assert.equal(isIdleReloadDue({ ...due, readyAt: IDLE_MS + 1 }), false)
  assert.equal(isIdleReloadDue({ ...due, isVisible: false }), false)
  assert.equal(isIdleReloadDue({ ...due, isHeld: true }), false)
})

test('같은 버전으로는 한 번만 새로고침하고, 기록할 수 없으면 하지 않는다', () => {
  const saved = new Map()
  const storage = () => ({ getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) })
  assert.equal(claimReload('b', storage), true)
  assert.equal(claimReload('b', storage), false)
  assert.equal(claimReload('c', storage), true)
  assert.equal(claimReload('d', () => { throw new Error('차단') }), false)
})

test('버전 파일이 아니면 무시한다', () => {
  assert.equal(parseVersion('{"version":"a"}'), 'a')
  for (const body of ['<!doctype html>', 'null', '{}', '{"version":1}', '']) assert.equal(parseVersion(body), null)
})

test('건 미루기를 모두 풀어야 미루지 않는다', () => {
  const [first, second] = [holdReload(), holdReload()]
  first()
  assert.equal(isReloadHeld(), true)
  second()
  assert.equal(isReloadHeld(), false)
})

test('버전은 화면 파일 이름이 바뀔 때만 바뀌고 HTML에 한 번 들어간다', () => {
  const html = (script, style, title = '') => `<html><head><title>${title}</title><script type="module" crossorigin src="/assets/${script}.js"></script><link rel="stylesheet" crossorigin href="/assets/${style}.css"></head></html>`
  const version = appVersionOf(html('index-a', 'index-a'))
  assert.equal(appVersionOf(html('index-a', 'index-a', '제목')), version)
  assert.notEqual(appVersionOf(html('index-b', 'index-a')), version)
  assert.notEqual(appVersionOf(html('index-a', 'index-b')), version)
  assert.equal(withAppVersion(html('index-a', 'index-a'), version).split(`<meta name="app-version" content="${version}" />`).length, 2)
  assert.throws(() => appVersionOf(readFileSync(new URL('../../index.html', import.meta.url), 'utf8')))
})
