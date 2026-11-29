import { useLayoutEffect, useRef } from 'react'
import { nextAnchor } from './scrollAnchor'

const TOP_GAP = 8

// 새 메시지가 오면 이어진 첫 메시지를 대화 영역 위쪽에 맞춘다. 내용이 짧으면 브라우저가 맨 아래에서 멈춘다.
// 사용자가 직접 스크롤하면 다음 장면·답변 전까지 위치를 건드리지 않는다.
// offset: stream 안에서 첫 메시지 앞에 있는 요소 수. pending: 응답 상태처럼 메시지 수 없이 화면이 바뀌는 값.
export function useAnchoredScroll(roles: (string | undefined)[], offset: number, pending: string) {
  const log = useRef<HTMLDivElement>(null)
  const stream = useRef<HTMLDivElement>(null)
  const state = useRef({ count: 0, anchor: 0, follow: true, height: 0, top: 0 })
  useLayoutEffect(() => {
    const element = log.current
    if (!element) return
    const current = state.current
    const anchor = nextAnchor(current.count, current.anchor, roles)
    if (anchor !== current.anchor || current.count === 0) current.follow = true
    current.anchor = anchor
    current.count = roles.length
    const scroll = () => {
      current.height = element.clientHeight
      if (!current.follow) return
      const target = current.anchor > 0 ? stream.current?.children[current.anchor + offset] : undefined
      element.scrollTop = target ? element.scrollTop + target.getBoundingClientRect().top - element.getBoundingClientRect().top - TOP_GAP : 0
      current.top = element.scrollTop
    }
    scroll()
    const observer = new ResizeObserver(scroll)
    observer.observe(element)
    if (stream.current) observer.observe(stream.current)
    return () => observer.disconnect()
  }, [roles.length, pending]) // eslint-disable-line react-hooks/exhaustive-deps
  function onScroll() {
    const element = log.current!
    const current = state.current
    // 영역 높이가 바뀌며 생긴 스크롤과 위에서 맞춘 스크롤은 사용자의 조작이 아니다.
    if (element.clientHeight !== current.height || Math.abs(element.scrollTop - current.top) <= 2) return
    current.follow = false
  }
  return { log, stream, onScroll }
}
