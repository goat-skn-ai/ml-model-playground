import { defineAsyncComponent, h, type Component } from 'vue'

// 페이지를 자동으로 새로 고치지 않는다. 설정 주소를 유지한 채 사용자가 다시 열 수 있다.
export function screen(name: string, loader: () => Promise<{ default: Component }>, label = '딥러닝') {
  // Chromium은 실패한 모듈 주소도 기억한다. 같은 빌드의 해당 단원 파일만 다시 요청한다.
  const assets = new URL(/* @vite-ignore */ '.', import.meta.url).href
  let next = loader
  return defineAsyncComponent({
    loader: () => next(),
    delay: 200,
    loadingComponent: () => h('p', { role: 'status' }, label + ' 화면을 여는 중입니다.'),
    onError(error, retry, fail, attempt) {
      if (attempt > 2) {
        next = loader
        return fail()
      }
      const address = error.message.match(/Failed to fetch dynamically imported module: (\S+)/)?.[1]
      if (address?.startsWith(assets)) {
        const file = address.slice(assets.length).split('?')[0]
        if (file.startsWith(name + '-') && /^[\w-]+\.js$/.test(file)) {
          const url = assets + file + '?retry=' + attempt
          next = async () => {
            const module = await import(/* @vite-ignore */ url)
            if (!module.default) throw error
            return module
          }
        }
      }
      window.setTimeout(retry, attempt * 500)
    },
    errorComponent: () =>
      h('div', { class: 'error', role: 'alert' }, [
        h('p', '화면을 불러오지 못했습니다.'),
        h('button', { type: 'button', onClick: () => window.location.reload() }, '다시 열기'),
      ]),
  })
}
