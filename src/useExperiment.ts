import { examples } from './boosting/registry'
import { ref, computed, shallowRef, onMounted, onBeforeUnmount, nextTick, watch } from 'vue'
import {
  hashFor,
  decodeHash,
  normalize,
  models,
  treeLimit,
  maxK,
  type Config,
  type Run,
  type Result,
} from './domain/model'
import { initial, plan, transfer, type Search, type Finding } from './domain/search'
import type { Dataset } from './domain/data'
export function read<T>(name: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem('ml1:' + name) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function save(name: string, value: unknown) {
  try {
    localStorage.setItem('ml1:' + name, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
const deepHash = () => /^#\/deep-learning(?:[/?]|$)/.test(location.hash)
export function jump(id: string) {
  if (deepHash()) return
  const target = document.getElementById(id)
  if (id === 'settings') target?.querySelector('.controls')?.scrollTo(0, 0)
  if (target) {
    target.tabIndex = -1
    target.focus({ preventScroll: true })
    target.scrollIntoView({ block: 'start' })
  }
}
export function useExperiment() {
  const local = ref(
    read<Run[]>('runs', [])
      .filter(
        (r) => r?.config && r.result?.tree && (!r.config.model || Object.hasOwn(models, r.config.model)),
      )
      .map((r) => ({ ...r, config: normalize(r.config) })),
  )
  const seen = ref(read<Dataset[]>('seen', []))
  const storageWarning = ref(false)
  const home = ref(!Object.hasOwn(models, location.hash.slice(2).split('?')[0]))
  const c = ref(decodeHash(location.hash))
  const current = shallowRef<Run>(),
    previous = shallowRef<Run>()
  const stale = computed(() => current.value && hashFor(current.value.config) !== hashFor(c.value))
  const phase = ref<'loading' | 'ready' | 'running' | 'final' | 'error' | 'stopped'>('loading')
  const status = ref('파이썬 준비 중')
  const busy = computed(() => phase.value === 'running' || phase.value === 'final')
  const tuning = ref(false)
  const key = computed(() => c.value.model + '/' + c.value.dataset)
  const findings = ref<Record<string, Finding>>({})
  const finding = computed(() => findings.value[key.value])
  const search = ref(initial(c.value))
  const searching = ref(false),
    cancelled = ref(false),
    done = ref(0),
    remaining = ref(0)
  let started = 0,
    request: Search
  watch([key, home], () => {
    if (searching.value) stop()
    tuning.value = false
    cancelled.value = false
    search.value = initial(c.value)
  })
  watch(c, () => {
    search.value.base = c.value
  })
  function startSearch() {
    if (phase.value !== 'ready' || plan(search.value).error) return
    request = JSON.parse(JSON.stringify(search.value))
    delete findings.value[key.value]
    searching.value = true
    cancelled.value = false
    done.value = remaining.value = 0
    started = performance.now()
    phase.value = 'running'
    status.value = '조합 찾는 중'
    worker?.postMessage({ search: request })
    nextTick(() => jump('results'))
  }
  function applySearch() {
    if (!finding.value || phase.value !== 'ready') return
    const { request: s, outcome: o } = finding.value
    c.value = transfer(s, o.rows[o.best])
    tuning.value = false
    execute()
  }
  let worker: Worker | undefined
  let active: Config
  // 입력 중 주소를 교체한 뒤 원래 링크를 다시 열어도 설정을 새로 읽는다.
  let visit = 0
  const deepRoute = () => deepHash() ? { hash: location.hash, key: ++visit } : null
  const deep = ref(deepRoute())
  const exampleRoute = () => examples.find(e => e.href === location.hash.split('?')[0])
  const example = shallowRef(exampleRoute())
  function route() {
    example.value = exampleRoute()
    deep.value = deepRoute()
    if (deep.value || example.value) {
      window.scrollTo(0, 0)
      return
    }
    if (!worker && phase.value === 'loading') prepare()
    home.value = !Object.hasOwn(models, location.hash.slice(2).split('?')[0])
    if (!home.value) {
      const next = decodeHash(location.hash)
      if (next.model !== c.value.model) {
        current.value = previous.value = undefined
      }
      c.value = next
    }
    nextTick(() => {
      window.scrollTo(0, 0)
      document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
    })
  }
  watch(
    c,
    () => {
      if (!deepHash() && !exampleRoute() && !home.value) history.replaceState(null, '', hashFor(c.value))
    },
    { deep: true },
  )
  watch(
    () => maxK(c.value),
    (limit) => {
      c.value.k = Math.min(limit, c.value.k)
    },
  )
  watch(
    () => treeLimit(c.value),
    (limit) => {
      c.value.n_estimators = Math.min(c.value.n_estimators, limit)
    },
  )
  function receive(result: Result) {
    if (active.model !== c.value.model) return
    const seenBefore = seen.value.includes(active.dataset)
    if (phase.value === 'final' && current.value) {
      current.value = { ...current.value, final: result }
    } else {
      previous.value = local.value.find(
        (row) => row.config.model === active.model && row.config.dataset === active.dataset,
      )
      current.value = { id: Date.now(), config: active, result, seenBefore }
    }
    const entry = current.value
    if ((active.method === 'test' || entry.final) && !seenBefore) seen.value.push(active.dataset)
    // 비교에 쓰는 수치만 저장하고 수천 개의 좌표와 각 노드는 남기지 않는다.
    const summary = (r: Result) => ({
      ...r,
      pairs: undefined,
      tree: {
        ...r.tree,
        grid: undefined,
        margins: undefined,
        vectors: undefined,
        probabilities: undefined,
        fixed: undefined,
        bounds: undefined,
        discrete: undefined,
        votes: undefined,
        stages: undefined,
        curve: active.model === 'svr' ? r.tree.curve : undefined,
        probes: r.tree.probes?.map((p) => ({ ...p, neighbors: p.neighbors.map((n) => [n[0]]) })),
        points: undefined,
        nodes: r.tree.nodes.slice(0, 1),
      },
      roc: [],
    })
    local.value = [
      { ...entry, result: summary(entry.result), final: entry.final ? summary(entry.final) : undefined },
      ...local.value.filter((r) => r.id !== entry.id),
    ].slice(0, 50)
    storageWarning.value = !save('seen', seen.value) || !save('runs', local.value)
    const id = entry.final ? 'final' : 'results'
    nextTick(() => jump(id))
  }
  function failed(message: string) {
    searching.value = false
    const loading = phase.value === 'loading'
    const during = loading && !message.includes('데이터 파일')
    worker?.terminate()
    phase.value = 'error'
    status.value =
      (during
        ? '준비하지 못했습니다. 인터넷 연결과 jsDelivr 접속을 확인해 주세요. '
        : loading
          ? '데이터 파일을 확인해 주세요. '
          : '계산을 마치지 못했습니다. ') + message
  }
  function prepare() {
    worker?.terminate()
    phase.value = 'loading'
    status.value = '파이썬 준비 중'
    try {
      const w = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' })
      worker = w
      w.onerror = (e) => {
        if (w === worker) failed(e.message || '계산 파일을 불러올 수 없습니다.')
      }
      w.onmessage = ({ data }) => {
        if (w !== worker) return
        if (data.type === 'error') return failed(data.message)
        if (data.type === 'progress') {
          status.value = data.message
          return
        }
        if (data.type === 'tick') {
          const stats = plan(request)
          done.value = data.count
          remaining.value = Math.ceil(
            ((performance.now() - started) / 1000) * (stats.fits / done.value - 1),
          )
          return
        }
        if (data.type === 'search') {
          searching.value = false
          findings.value[request.base.model + '/' + request.base.dataset] = {
            request,
            outcome: data.result,
          }
          nextTick(() => jump('results'))
        }
        if (data.type === 'result') receive(data.result)
        if (data.type === 'ready' || data.last) {
          phase.value = 'ready'
          status.value = '파이썬 준비 완료'
        }
      }
    } catch (error) {
      failed(String(error))
    }
  }
  function stop() {
    if (searching.value) {
      searching.value = false
      cancelled.value = true
    }
    worker?.terminate()
    worker = undefined
    if (busy.value) prepare()
    else {
      phase.value = 'stopped'
      status.value = '준비를 멈췄습니다.'
    }
  }
  function execute(final = false) {
    if (
      phase.value !== 'ready' ||
      (final &&
        (!current.value || stale.value || current.value.config.method === 'test' || current.value.final))
    )
      return
    active = normalize(c.value)
    phase.value = final ? 'final' : 'running'
    status.value = final ? '마지막 평가 중' : '학습 중'
    worker?.postMessage({ model: active.model, configs: [active], final })
  }
  onMounted(() => {
    window.addEventListener('hashchange', route)
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!deepHash() && !exampleRoute() && !worker && phase.value === 'loading') prepare()
    }))
  })
  onBeforeUnmount(() => {
    worker?.terminate()
    window.removeEventListener('hashchange', route)
  })
  return {
    example,
    deep,
    tuning,
    search,
    searching,
    cancelled,
    done,
    remaining,
    finding,
    startSearch,
    applySearch,
    local,
    seen,
    storageWarning,
    home,
    c,
    current,
    previous,
    stale,
    status,
    phase,
    busy,
    prepare,
    stop,
    execute,
  }
}
