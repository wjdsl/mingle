import { useEffect, useRef, useState } from 'react'
import skyImage from '../../assets/cloud/sky-islands.webp'
import airshipImage from '../../assets/cloud/airship.webp'
import { CLOUD_TRAILER, trailerText } from '../../projects/stories/cloudTrailer'
import './cloudTrailer.css'

const LAST = CLOUD_TRAILER.length - 1

export function CloudTrailer({ name, onDone }: { name: string; onDone(): void }) {
  const [index, setIndex] = useState(0)
  const shot = CLOUD_TRAILER[index]
  const dialog = useRef<HTMLDialogElement>(null)
  const action = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal() }, [])
  useEffect(() => {
    if (!shot.ms) return
    const timer = window.setTimeout(() => setIndex(old => old + 1), shot.ms)
    return () => clearTimeout(timer)
  }, [index, shot.ms])
  useEffect(() => { action.current?.focus({ preventScroll: true }) }, [index === LAST])
  // 건너뛰기·Escape는 마지막 문구로 먼저 보낸다. 마지막 장면에서는 결과로 넘어간다.
  function skip() { if (index === LAST) onDone(); else setIndex(LAST) }
  return <dialog className="ct-dialog" ref={dialog} aria-label="예고편" onCancel={event => { event.preventDefault(); skip() }} onClose={onDone}>
    {/* key가 바뀌면 그 장면의 움직임이 처음부터 다시 시작한다. 같은 배경의 자막만 바뀔 때는 이어진다. */}
    <div className="ct-stage" key={shot.scene} data-scene={shot.scene} aria-hidden="true">
      <img className="ct-sky" src={skyImage} alt="" />
      <div className="ct-tint" />
      {/* 정체를 알 수 없는 덩어리로만 그린다. */}
      <svg className="ct-shadow" viewBox="0 0 400 300" preserveAspectRatio="none"><path d="M-30 300C-10 214 48 208 92 176C112 160 104 128 118 94C134 54 164 34 200 34C236 34 266 54 282 94C296 128 288 160 308 176C352 208 410 214 430 300Z" /></svg>
      <div className="ct-clouds ct-clouds-far"><i /><i /><i /><i /></div>
      <img className="ct-ship" src={airshipImage} alt="" />
      <div className="ct-clouds ct-clouds-near"><i /><i /><i /></div>
      <div className="ct-rain" />
      <svg className="ct-bolt" viewBox="0 0 60 200"><polyline points="38,0 18,72 34,74 12,138 28,138 8,200" /></svg>
      <div className="ct-compass"><span className="ct-ticks" /><span className="ct-needle" /><span className="ct-pin" /></div>
      <div className="ct-flash" />
    </div>
    <div className="ct-caption" data-end={index === LAST || undefined} role="status" aria-live="polite">
      <p key={index}>{shot.speaker && <b>{shot.speaker}</b>}<span>{trailerText(shot, name)}</span></p>
    </div>
    {index === LAST
      ? <button type="button" className="ct-result" ref={action} onClick={onDone}>결과 보기 <span aria-hidden="true">→</span></button>
      : <button type="button" className="ct-skip" ref={action} onClick={skip}>건너뛰기 →</button>}
  </dialog>
}
