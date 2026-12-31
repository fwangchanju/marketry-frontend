import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadPage, PageLoadError } from './pageLoad.ts'

function fakeBrowser({ isOnline = true, isStorageBlocked = false } = {}) {
  const saved = new Map()
  const state = { reloads: 0 }
  const storage = {
    getItem: key => { if (isStorageBlocked) throw new Error('차단'); return saved.get(key) ?? null },
    setItem: (key, value) => saved.set(key, value),
    removeItem: key => saved.delete(key),
  }
  return { state, browser: () => ({ storage, isOnline, reload: () => { state.reloads += 1 } }) }
}
const fail = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'))
const tick = () => new Promise(resolve => setTimeout(resolve, 5))

test('화면 파일을 못 받으면 한 번만 새로고침하고, 또 실패하면 오류를 던진다', async () => {
  const { state, browser } = fakeBrowser()
  void loadPage(fail, browser)
  await tick()
  assert.equal(state.reloads, 1)
  await assert.rejects(loadPage(fail, browser), PageLoadError)
  assert.equal(state.reloads, 1)
})

test('한 번 받으면 다음 배포 때 다시 새로고침할 수 있다', async () => {
  const { state, browser } = fakeBrowser()
  void loadPage(fail, browser)
  await tick()
  assert.equal(await loadPage(() => Promise.resolve('화면'), browser), '화면')
  void loadPage(fail, browser)
  await tick()
  assert.equal(state.reloads, 2)
})

test('인터넷이 끊겼거나 저장소를 못 쓰면 새로고침하지 않는다', async () => {
  for (const options of [{ isOnline: false }, { isStorageBlocked: true }]) {
    const { state, browser } = fakeBrowser(options)
    await assert.rejects(loadPage(fail, browser), PageLoadError)
    assert.equal(state.reloads, 0)
  }
})
