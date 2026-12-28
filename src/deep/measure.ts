import { ref, onMounted, onUnmounted } from 'vue'
export function measure() {
  const plot = ref<SVGSVGElement>(),
    width = ref(360),
    font = ref(14)
  let frame = 0
  function resize() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      if (plot.value?.clientWidth) {
        width.value = Math.max(1, Math.round(plot.value.getBoundingClientRect().width))
        font.value = parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.875
      }
    })
  }
  const observer = new ResizeObserver(resize)
  const scale = new MutationObserver(resize)
  onMounted(() => {
    if (plot.value) observer.observe(plot.value)
    scale.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
  })
  onUnmounted(() => {
    observer.disconnect()
    scale.disconnect()
    cancelAnimationFrame(frame)
  })
  return { plot, width, font }
}
// 고정 좌표로 그린 점 그림에서도 글자만 실제 픽셀 크기를 유지한다.
export const vPlot = {
  mounted(el: SVGSVGElement) {
    const observer = new ResizeObserver(() => {
      const width = el.getBoundingClientRect().width
      if (width) el.style.fontSize = (el.viewBox.baseVal.width / width) * 0.875 + 'rem'
    })
    observer.observe(el)
    observers.set(el, observer)
  },
  unmounted(el: SVGSVGElement) {
    observers.get(el)?.disconnect()
  },
}
const observers = new WeakMap<SVGSVGElement, ResizeObserver>()
