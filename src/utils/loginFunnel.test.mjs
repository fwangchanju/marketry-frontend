import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

function memoryStorage() {
  const map = new Map()
  return { getItem: key => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: key => map.delete(key) }
}

const sent = []
globalThis.fetch = (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return Promise.resolve() }
const { hasPendingLogin, reportLoginOpened, reportLoginResult, reportLoginStarted, takePendingLogin } = await import('./loginFunnel.ts')

beforeEach(() => {
  globalThis.localStorage = memoryStorage()
  globalThis.sessionStorage = memoryStorage()
  sent.length = 0
})

test('로그인 시작은 제공자를 남기고 돌아온 화면이 한 번만 꺼낸다', () => {
  reportLoginStarted('kakao')
  assert.equal(hasPendingLogin(), true)
  assert.equal(takePendingLogin(), 'kakao')
  assert.equal(takePendingLogin(), null)
  assert.deepEqual(sent.map(event => event.body), [{ step: 'START', provider: 'kakao' }])
})

test('창 열림과 결과를 보낸다', () => {
  reportLoginOpened()
  reportLoginResult('google', 'CANCEL')
  assert.deepEqual(sent.map(event => event.body), [{ step: 'OPEN' }, { step: 'CANCEL', provider: 'google' }])
  assert.equal(sent[0].url, '/api/metrics/login-events')
})

test('집계 제외 브라우저는 아무것도 보내거나 남기지 않는다', () => {
  localStorage.setItem('visit.ignore', '1')
  reportLoginOpened()
  reportLoginStarted('naver')
  assert.equal(sent.length, 0)
  assert.equal(hasPendingLogin(), false)
})

test('모르는 제공자 값은 꺼내지 않는다', () => {
  sessionStorage.setItem('login.pending', 'apple')
  assert.equal(takePendingLogin(), null)
})
