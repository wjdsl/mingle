import { useEffect, useState } from 'react'

// 모바일 키보드는 일부 브라우저에서 CSS dvh를 바꾸지 않는다.
export function useViewportHeight() {
  const readHeight = () => Math.round(window.visualViewport?.height ?? window.innerHeight)
  const [height, setHeight] = useState(readHeight)
  useEffect(() => {
    const update = () => setHeight(readHeight())
    window.addEventListener('resize', update)
    window.visualViewport?.addEventListener('resize', update)
    return () => {
      window.removeEventListener('resize', update)
      window.visualViewport?.removeEventListener('resize', update)
    }
  }, [])
  return height
}

// iOS(카카오톡 인앱 브라우저 포함)는 키보드를 열 때 화면을 줄이지 않고 위로 밀어 올린다.
// 높이만 줄이면 밀린 자리에 빈 바탕이 보이므로 보이는 영역의 위치(top)도 따라간다.
export function useViewportFrame() {
  const read = () => {
    const viewport = window.visualViewport
    const height = Math.round(viewport?.height ?? window.innerHeight)
    // 확대해서 보는 중에는 위치를 따라가지 않는다(화면을 옮겨 볼 수 있어야 한다).
    const top = (viewport?.scale ?? 1) > 1.01 ? 0 : Math.max(0, Math.round(viewport?.offsetTop ?? 0))
    const keyboard = document.activeElement?.tagName === 'TEXTAREA' && height <= 560
    return { height, top, keyboard }
  }
  const [frame, setFrame] = useState(read)
  useEffect(() => {
    // 포커스 변화에는 반응하지 않는다. 전송 버튼을 누르는 순간 배치가 바뀌면 클릭이 빗나간다.
    const update = () => setFrame(old => {
      const next = read()
      return old.height === next.height && old.top === next.top && old.keyboard === next.keyboard ? old : next
    })
    window.addEventListener('resize', update)
    window.visualViewport?.addEventListener('resize', update)
    window.visualViewport?.addEventListener('scroll', update)
    return () => {
      window.removeEventListener('resize', update)
      window.visualViewport?.removeEventListener('resize', update)
      window.visualViewport?.removeEventListener('scroll', update)
    }
  }, [])
  return frame
}
