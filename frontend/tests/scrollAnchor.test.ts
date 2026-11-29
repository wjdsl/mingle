import test from 'node:test'
import assert from 'node:assert/strict'
import { nextAnchor } from '../src/features/chat/scrollAnchor.ts'

const c = 'character', u = 'user'

test('처음 화면은 첫 장면의 처음부터 보여 준다', () => {
  assert.equal(nextAnchor(0, 0, [undefined, c, c]), 0)
})
test('기록 화면에서 돌아오면 마지막 답부터 보여 준다', () => {
  assert.equal(nextAnchor(0, 0, [c, u, c, c, u, c]), 4)
})
test('답을 보내고 반응이 올 때까지 내 답이 기준이다', () => {
  assert.equal(nextAnchor(2, 0, [c, c, u]), 2)
  assert.equal(nextAnchor(3, 2, [c, c, u, c, c]), 2)
})
test('다음 장면은 새로 이어진 첫 메시지부터 보여 준다', () => {
  assert.equal(nextAnchor(4, 2, [c, c, u, c, undefined, undefined, c]), 4)
})
test('답 없이 오는 마지막 장면 응답은 그 응답부터 보여 준다', () => {
  assert.equal(nextAnchor(2, 0, [c, c, c]), 2)
})
test('메시지 수가 같으면 기준을 유지하고, 새로 시작하면 처음으로 돌아간다', () => {
  assert.equal(nextAnchor(3, 2, [c, c, u]), 2)
  assert.equal(nextAnchor(5, 3, [c]), 0)
})
