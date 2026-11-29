import toto from '../../assets/cloud/toto.webp'
import bibi from '../../assets/cloud/bibi.webp'
import nana from '../../assets/cloud/nana.webp'
import kiki from '../../assets/cloud/kiki.webp'
import dudu from '../../assets/cloud/dudu.webp'
import { FeedbackButton } from './FeedbackButton'
import fridgePoster from '../../assets/fridge/poster.webp'
import fridgePortrait from '../../assets/fridge/fridge-smug.webp'
import chairmanLobby from '../../assets/fridge/chairman-lobby.webp'
import { useEffect, useRef, useState } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { StoryProject } from '../../projects/stories/catalog'
import purumaImage from '../../assets/puruma/happy.png'
import { purumaStoryMode } from '../../services/apiPurumaStoryClient'
import { storyClientMode } from '../../services/storyClient'
import { shareProject } from '../../services/shareProject'
import { shareEvents } from '../../services/shareEvents'
import { saveResultImage } from '../../services/resultImage'

export function ActionButton({ secondary = false, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { secondary?: boolean }) {
  return <button {...props} className={`${secondary ? 'p-secondary' : 'p-primary'} ${className}`} />
}

function usesGemini(project: StoryProject) {
  return (project.id === 'puruma' ? purumaStoryMode() : storyClientMode()) === 'api'
}

const geminiNoticeFor = (project: StoryProject) => project.id === 'puruma' ? '입력은 Gemini에 전송돼요.' : '입력은 Gemini에 전송돼요. 마지막 장면은 고정 연출이에요.'
// 세 작품 모두 진행이 이 기기에 저장된다(storyProgress.ts, 푸르마는 2026-11-22부터).
const progressNote = (_project: StoryProject) => '진행은 이 기기에 저장돼서 이어할 수 있어요.'

export function DemoNotice({ compact = false, project }: { compact?: boolean; project: StoryProject }) {
  if (usesGemini(project)) return compact
    ? <details className="p-demo-details"><summary>Gemini 모드 <span aria-hidden="true">ⓘ</span></summary><p>{geminiNoticeFor(project)} {progressNote(project)}</p></details>
    : <p className="p-demo-notice">{geminiNoticeFor(project)} {progressNote(project)}</p>
  if (!compact) return <p className="p-demo-notice">실제 AI 없이 정해진 대사로 답하는 체험이에요.<br />{progressNote(project)}</p>
  return <details className="p-demo-details"><summary>시연 모드 <span aria-hidden="true">ⓘ</span></summary><p>실제 AI는 연결되어 있지 않아요. 직접 입력에도 정해진 대사로 답해요. {progressNote(project)}</p></details>
}

export function AppShell({ project, onBack, onHome, children, immersive = false }: { immersive?: boolean; project: StoryProject; onBack?: () => void; onHome(): void; children: ReactNode }) {
  return <div className={`p-work theme-${project.id}`}>
    {immersive ? <header className="p-work-header p-immersive-header">
      <button className="p-icon-button" onClick={onBack} aria-label="이전 화면으로">←</button>
      <span className="p-chat-work-title" title={project.title}>{project.id === 'fridge' ? '냉장고 회장님' : project.title}</span>
      <details className="p-chat-menu"><summary aria-label="채팅 메뉴">···</summary><div><button onClick={onHome}>MINGLE 홈으로</button><FeedbackButton /><p>{usesGemini(project) ? geminiNoticeFor(project) : 'Mock 모드 · 정해진 대사로 진행돼요.'} {progressNote(project)}</p></div></details>
    </header> : <header className="p-work-header"><div className="p-header-navigation">
      {onBack && <button className="p-icon-button" onClick={onBack} aria-label="이전 화면으로">←</button>}
      <button className="p-wordmark p-home-button" onClick={onHome} aria-label="MINGLE 홈으로">mingle<span>✳</span></button>
    </div><div className="p-header-tools"><FeedbackButton compact /><DemoNotice compact project={project} /></div></header>}{children}
  </div>
}

export function ExitDialog({ onCancel, onLeave }: { onCancel(): void; onLeave(): void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog className="p-exit-dialog" ref={dialog} onCancel={event => { event.preventDefault(); onCancel() }} aria-labelledby="exit-heading">
    <h2 id="exit-heading">홈으로 돌아갈까요?</h2><p>다시 들어오면 처음부터 시작해요.</p>
    <div><ActionButton secondary onClick={onCancel}>계속 대화하기</ActionButton><ActionButton onClick={onLeave}>홈으로</ActionButton></div>
  </dialog>
}

export function ResultActions({ project, onRestart, onHome, children, imageCard = false }: { project: StoryProject; onRestart(): void; onHome(): void; children?: ReactNode; imageCard?: boolean }) {
  const [feedback, setFeedback] = useState('')
  const [manualLink, setManualLink] = useState('')
  async function share() {
    // 버튼을 누른 시점에 한 번만 센다. 네이티브 공유에서 링크 복사 등으로 넘어가도 다시 세지 않는다.
    shareEvents.record(project.id, 'share_click')
    const result = await shareProject(project.title, project.id)
    setFeedback(result.message); setManualLink(result.manualLink ?? '')
  }
  async function saveImage() {
    shareEvents.record(project.id, 'image_save_click')
    const card = document.querySelector<HTMLElement>('.p-result-card, .graduation-card')
    if (!card) { setFeedback('저장할 카드를 찾지 못했어요.'); return }
    try { await saveResultImage(card, `mingle-${project.id}.png`); setFeedback('결과 카드를 이미지로 저장했어요.') }
    catch { setFeedback('이미지를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.') }
    setManualLink('')
  }
  return <div className="p-result-actions">
    <ActionButton onClick={onHome}>다른 작품 보기 <span aria-hidden="true">→</span></ActionButton>
    <div className="p-secondary-actions"><ActionButton secondary onClick={onRestart}>다시 체험하기</ActionButton><ActionButton secondary onClick={() => void share()}>작품 링크 공유</ActionButton>{imageCard && <ActionButton secondary onClick={() => void saveImage()}>이미지 저장</ActionButton>}{children}</div>
    <p className="p-share-status" role="status">{feedback}</p>
    {manualLink && <label className="p-manual-link">공유 링크<input value={manualLink} readOnly onFocus={e => e.target.select()} /></label>}
  </div>
}

// 정해진 그림이 따로 있는 결말. 동업자 결말은 로비의 회장 그림을 보여 준다(2026-11-29 기획 결정).
const ENDING_ART: Record<string, { src: string; alt: string }> = {
  fridge_rel_stage_3: { src: chairmanLobby, alt: '직원들의 인사를 받으며 회사 로비를 걷는 회장' },
}

export function CharacterPortrait({ project, name, compact = false, ending }: { project: StoryProject; name?: string; compact?: boolean; ending?: string }) {
  const art = ending ? ENDING_ART[ending] : undefined
  if (art) return <img className="p-fridge-art" src={art.src} alt={art.alt} />
  if (project.id === 'puruma') return <img className="p-puruma-image" src={purumaImage} alt="신입생 푸르마" />
  if (project.id === 'fridge') return <img className={`p-fridge-art ${compact ? 'p-compact' : ''}`} src={compact ? fridgePortrait : fridgePoster} alt={compact ? '원룸의 냉장고 회장' : '우리 집 냉장고가 재벌 회장님이다 공식 제공 포스터'} />
  const portraits: Record<string, string> = { 토토: toto, 비비: bibi, 나나: nana, 키키: kiki, 두두: dudu }
  const character = project.characters.find(c => c.name === name) ?? project.characters[0]
  return <img className={`p-cloud-portrait ${compact ? 'p-compact' : ''}`} src={portraits[character.name]} alt={`${character.name} 구조대원`} />
}
