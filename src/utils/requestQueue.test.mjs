import assert from 'node:assert/strict'
import test from 'node:test'
import { queued } from './requestQueue.ts'

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

test('동시에 네 개까지만 받고 모두 끝낸다', async () => {
  let running = 0
  let most = 0
  const { signal } = new AbortController()
  const results = await Promise.all(Array.from({ length: 6 }, (_, index) => queued(async () => {
    running += 1
    most = Math.max(most, running)
    await wait(450)
    running -= 1
    return index
  }, signal)))
  assert.deepEqual(results, [0, 1, 2, 3, 4, 5])
  assert.equal(most, 4)
})

test('떠난 달의 요청은 보내지 않고, 다음 달이 기다리지 않는다', async () => {
  const left = new AbortController()
  let sent = 0
  const old = Array.from({ length: 30 }, () => queued(async () => { sent += 1; await wait(50) }, left.signal).catch(() => 'aborted'))
  left.abort()
  const startedAt = Date.now()
  assert.equal(await queued(async () => 'next', new AbortController().signal), 'next')
  assert.ok(Date.now() - startedAt < 1500)
  await Promise.all(old)
  assert.equal(sent, 0)
})
