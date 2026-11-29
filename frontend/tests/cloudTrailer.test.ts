import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CLOUD_TRAILER, trailerText } from '../src/projects/stories/cloudTrailer.ts'

const scenario = readFileSync(new URL('../../docs/stories/cloud/cloud-scenario.md', import.meta.url), 'utf8')

test('컷신의 대사와 마지막 문구는 10턴 시나리오 원문이다', () => {
  // 첫 장면 자막은 구현 초안이다.
  for (const shot of CLOUD_TRAILER.slice(1)) assert.ok(scenario.includes(shot.text), shot.text)
})

test('마지막 장면만 버튼을 기다리고, 그 앞은 15초 안팎에 끝난다', () => {
  const timed = CLOUD_TRAILER.slice(0, -1)
  assert.ok(timed.every(shot => shot.ms && shot.ms > 0))
  assert.equal(CLOUD_TRAILER.at(-1)?.ms, undefined)
  assert.equal(CLOUD_TRAILER.at(-1)?.scene, 'end')
  const total = timed.reduce((sum, shot) => sum + (shot.ms ?? 0), 0)
  assert.ok(total >= 10000 && total <= 16000, String(total))
})

test('호칭 자리표시는 입력한 그대로 바뀐다', () => {
  const dudu = CLOUD_TRAILER.find(shot => shot.speaker === '두두')!
  assert.equal(trailerText(dudu, '민트'), '……민트. 잘했어.')
  assert.equal(trailerText(dudu, '$&'), '……$&. 잘했어.')
})
