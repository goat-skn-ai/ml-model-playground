import { computed, reactive, watch } from 'vue'
export const range = (a: number, b: number, step = 1) =>
  Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => +(a + i * step).toFixed(8))
export function options<K extends string>(defaults: Record<K, number>, choices: Record<K, number[]>) {
  const [path, query] = location.hash.split('?'),
    params = new URLSearchParams(query)
  const c = reactive({ ...defaults }) as Record<K, number>
  for (const k of Object.keys(defaults) as K[]) {
    const s = params.get(k)
    if (s?.trim() && choices[k].includes(+s)) c[k] = +s
  }
  const link = computed(
    () => path + '?' + new URLSearchParams(Object.keys(c).map((k) => [k, String(c[k as K])])),
  )
  watch(
    link,
    (v) => {
      if (location.hash.split('?')[0] === path) history.replaceState(null, '', v)
    },
    { immediate: true },
  )
  return { c, link, reset: () => Object.assign(c, defaults) }
}
