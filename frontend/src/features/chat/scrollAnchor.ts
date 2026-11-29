// 채팅에서 화면 위쪽에 맞출 메시지 번호를 정한다. roles는 지금 메시지 목록의 role(알림·이미지는 undefined)이다.
// 새로 이어진 내용은 맨 아래가 아니라 첫 줄부터 읽을 수 있어야 한다.
export function nextAnchor(previousCount: number, anchor: number, roles: (string | undefined)[]): number {
  // 처음 화면(또는 새로 시작·기록 화면에서 복귀): 마지막으로 답한 곳부터, 답한 적이 없으면 처음부터.
  if (previousCount === 0 || roles.length < previousCount) return Math.max(roles.lastIndexOf('user'), 0)
  if (roles.length === previousCount) return anchor
  // 내 답 뒤에 온 반응은 내 답을 위에 둔 채 보여 주고, 그 밖의 새 장면은 첫 메시지부터 보여 준다.
  return roles[previousCount - 1] === 'user' ? previousCount - 1 : previousCount
}
