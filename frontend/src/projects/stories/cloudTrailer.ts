// 구름섬 결말 컷신 (2026-11-29 청중 피드백: 예고편이 중간에 끊긴 느낌, 폭풍을 뚫고 나가는 짧은 영상 제안)
// - 10턴과 결과 카드 사이에 한 번 보여 준다. 영상 파일 없이 장면별 배경·움직임을 코드로 그린다.
// - 대사와 검은 하늘 지문, 마지막 문구는 docs/stories/cloud/cloud-scenario.md 10턴 고정 연출 원문이다.
//   첫 장면 자막('폭풍 구름을 뚫고')만 구현 초안이다.
// - 그림자·검은 하늘·나침반의 정체와 마지막 주민을 구했는지는 말하지 않는다.
export type TrailerScene = 'storm' | 'clear' | 'dark' | 'compass' | 'end'

export type TrailerShot = {
  scene: TrailerScene
  // 다음 장면으로 넘어가는 시간. 마지막 장면은 없고 버튼을 누를 때까지 머문다.
  ms?: number
  speaker?: string
  text: string
}

export const CLOUD_TRAILER: readonly TrailerShot[] = [
  { scene: 'storm', ms: 3400, text: '폭풍 구름을 뚫고' },
  { scene: 'clear', ms: 2800, speaker: '두두', text: '……{{user}}. 잘했어.' },
  { scene: 'dark', ms: 3200, text: '하늘 전체가 검게 변하고, 구름 위에 거대한 그림자가 드리운다.' },
  { scene: 'dark', ms: 2400, speaker: '키키', text: '…나도 처음 봐…' },
  { scene: 'compass', ms: 3400, speaker: '비비', text: '나침반이… 처음 보는 방향을 가리켜.' },
  { scene: 'end', text: '나침반이 가리킨 곳은 본편에서' },
]

export function trailerText(shot: TrailerShot, name: string): string {
  return shot.text.replaceAll('{{user}}', () => name)
}
