<script setup lang="ts">
import { computed, ref, shallowRef, watch, onUnmounted } from 'vue'
import { record } from './records'
import { closeCounts } from '../domain/paired'
import { settings, keys, names, url, format as f, type Settings } from './settings'

import { python } from './code'
import type { Training, Trace } from './train'
import Chart from './Chart.vue'
import Layout from './Layout.vue'
import Copy from './Copy.vue'
const props = defineProps<{ reg: boolean; hash: string }>()
defineEmits(['history'])
const c = ref(settings(new URLSearchParams(props.hash.split('?')[1])))
const normalized = computed(() => settings(new URLSearchParams(url(props.reg, c.value).split('?')[1])))
const link = computed(() => url(props.reg, normalized.value))
watch(
  link,
  (v) => {
    if (location.hash.startsWith('#/deep-learning/')) history.replaceState(null, '', v)
  },
  { immediate: true },
)
function reset(problem: string) {
  c.value = settings(new URLSearchParams({ problem }))
}
type Run = {
  id: number
  title: string
  summary: string
  url: string
  c: Settings
  reg: boolean
  positions?: number[]
  loss: number[]
  values: number[]
  correct: number[]
}
const current = shallowRef<Run>(),
  previous = shallowRef<Run>(),
  training = shallowRef<Training>(),
  trace = shallowRef<Trace>(),
  groups = shallowRef<Trace[][]>([])
const progress = ref(0),
  busy = ref(false),
  seconds = ref(0),
  notice = ref('')
let worker: Worker | undefined
function stop() {
  worker?.terminate()
  worker = undefined
  busy.value = false
}
onUnmounted(stop)
function canCompare(r: Run) {
  return (
    !!current.value &&
    r.id !== current.value.id &&
    r.reg === props.reg &&
    (props.reg || r.c.problem === current.value.c.problem)
  )
}
function choose(r: Run) {
  previous.value = r
  document.getElementById('prior')?.scrollIntoView()
}
defineExpose({ canCompare, choose })
function start() {
  const cfg = normalized.value
  c.value = { ...cfg }
  const reg = props.reg
  const started = performance.now()
  stop()
  notice.value = ''
  progress.value = seconds.value = 0
  const w = (worker = reg
    ? new Worker(new URL('./regularize.worker.ts', import.meta.url), { type: 'module' })
    : new Worker(new URL('./optimize.worker.ts', import.meta.url), { type: 'module' }))
  busy.value = true
  w.onerror = () => {
    stop()
    notice.value = '학습을 마치지 못했습니다. 다시 시도해 주세요.'
  }
  w.onmessage = ({ data }) => {
    if (w !== worker) return
    if (data.epoch) {
      progress.value = data.epoch
      seconds.value = Math.ceil(((performance.now() - started) / 1000) * (cfg.epochs / data.epoch - 1))
      return
    }
    stop()
    const t: Training = data.training,
      o: Trace = data.trace
    training.value = t
    trace.value = o
    groups.value = data.groups
    const values = reg
      ? [...t.history.at(-1)!, t.best + 1, t.history[t.best][2]]
      : [...o.path.at(-1)!, o.losses.at(-1)!]
    current.value = {
      id: Date.now(),
      c: cfg,
      reg,
      url: url(reg, cfg),
      title:
        (reg ? '09 반달 분류' : cfg.problem === 'scalar' ? '08 최소점' : '08 회귀') +
        ' · ' +
        keys(reg)
          .filter((k) => k !== 'problem')
          .map((k) => names[k] + ' ' + cfg[k])
          .join(' · '),
      summary: reg
        ? '검증 손실 ' + f(values[2]) + ' · 검증 정확도 ' + f(values[3])
        : '마지막 손실 ' + f(values.at(-1)!),
      values,
      positions: !reg && cfg.problem === 'scalar' ? o.path.map((row) => row[0]) : undefined,
      loss: reg ? t.history.map((row) => row[2]) : o.losses,
      correct: t?.correct ?? [],
    }
    try {
      previous.value = record(current.value, canCompare)
    } catch {
      notice.value = '이 브라우저에 기록을 저장하지 못했습니다.'
    }
  }
  w.postMessage({ reg, c: cfg })
}
const labels = ['학습 손실', '학습 정확도', '검증 손실', '검증 정확도', '최저점 에폭', '최저 검증 손실']
const changed = computed(() =>
  keys(props.reg).filter((k) => previous.value?.c[k] !== current.value?.c[k]),
)
const comparisonLabels = computed(() =>
  props.reg
    ? labels
    : [
        ...(current.value?.c.problem === 'scalar'
          ? ['마지막 w']
          : ['마지막 가중치 1', '마지막 가중치 2', '마지막 가중치 3', '마지막 편향']),
        '마지막 손실',
        '처음 손실이 0.01 미만인 갱신',
      ],
)
function comparisonValue(r: Run, i: number) {
  if (props.reg) return i === 4 ? r.values[i] : f(r.values[i])
  if (i === comparisonLabels.value.length - 1) {
    const hit = r.loss.findIndex((v) => v < 0.01)
    return hit < 0 ? '도달하지 않음' : hit + '번째'
  }
  if (i === comparisonLabels.value.length - 2) return f(r.loss.at(-1)!)
  return r.values.length === 1 ? '기록 없음' : f(r.values[i])
}
const optReading = computed(() => {
  const a = previous.value!,
    b = current.value!
  const overlap = a.loss.every(
    (v, i) => i >= b.loss.length || Math.abs(v - b.loss[i]) <= 1e-12 * Math.max(1, v),
  )
  const text = overlap
    ? a.loss.length === b.loss.length
      ? '두 손실 곡선이 겹칩니다.'
      : '같은 횟수까지 두 손실 곡선이 겹칩니다.'
    : '마지막 손실은 ' +
      (a.loss.at(-1)! === b.loss.at(-1)!
        ? '같습니다.'
        : a.loss.at(-1)! > b.loss.at(-1)!
          ? '줄었습니다.'
          : '늘었습니다.')
  if (!a.positions || !b.positions) return text
  const crossings = (w: number[]) => w.filter((v, i) => i && (v - 3) * (w[i - 1] - 3) < 0).length
  const before = crossings(a.positions),
    after = crossings(b.positions)
  return text + ' w가 최소점 3을 지나친 횟수는 전에는 ' + before + '번, 후에는 ' + after + '번입니다.'
})
const paired = computed(() => {
  const a = previous.value!,
    b = current.value!
  const before = a.correct.filter((v, i) => v && !b.correct[i]).length,
    after = b.correct.filter((v, i) => v && !a.correct[i]).length
  const diff = b.values[2] - a.values[2]
  return (
    '검증 손실은 ' +
    (diff === 0 ? '같습니다.' : diff < 0 ? '줄었습니다.' : '늘었습니다.') +
    ' 같은 검증점 520개 중 이전 모델만 맞힌 점은 ' +
    before +
    '개, 지금 모델만 맞힌 점은 ' +
    after +
    '개입니다. 검증 정확도는 ' +
    (closeCounts(before, after) ? '비슷합니다.' : before < after ? '올랐습니다.' : '내렸습니다.')
  )
})
const reading = computed(() => {
  const {
    values: [tl, ta, vl, , e, low],
    c: s,
  } = current.value!
  if (tl > 0.3 && ta < 0.9)
    return (
      '학습 손실이 ' +
      f(tl) +
      '이고 학습 정확도도 ' +
      f(ta) +
      '입니다. 과소적합일 수 있습니다. ' +
      (s.decay >= 0.01
        ? 'weight decay를 줄여 보세요.'
        : s.hidden <= 16
          ? '은닉 뉴런 수를 늘려 보세요.'
          : s.epochs < 400
            ? '에폭 수를 늘려 보세요.'
            : s.dropout
              ? 'Dropout 비율을 줄여 보세요.'
              : '학습 설정을 바꿔 비교해 보세요.')
    )
  const rise = vl - low > Math.max(0.03, 0.1 * low)
  return (
    '학습 정확도는 ' +
    f(ta) +
    '입니다. 검증 손실은 ' +
    e +
    '번째 에폭에서 ' +
    f(low) +
    ', 마지막에 ' +
    f(vl) +
    '입니다. ' +
    (rise && tl < training.value!.history[e - 1][0]
      ? '학습 손실은 줄었지만 검증 손실이 올라 과적합이 나타났습니다.'
      : '과적합이 뚜렷하지 않습니다.')
  )
})
</script>
<template>
  <slot name="intro" :c="c" :busy="busy" :reset="reset" /><Layout
    ><template #controls>
      <fieldset class="inputs" :disabled="busy">
        <slot name="controls" :c="c" :normalized="normalized" />
      </fieldset>
      <div class="controls-row">
        <button v-if="!busy" class="primary" @click="start">학습 시작</button
        ><template v-else
          ><button @click="stop">학습 멈춤</button
          ><progress :max="c.epochs" :value="reg ? progress : undefined" /><span
            ><template v-if="reg">{{ progress }} / {{ c.epochs }} · </template>
            {{ progress ? '약 ' + seconds + '초 남음' : '계산 중' }}</span
          ></template
        ><button :disabled="busy" @click="reset(c.problem)">처음 설정으로</button
        ><a :href="link">현재 설정 링크</a>
      </div>
      <p role="status">{{ notice }}</p>
    </template>
    <section v-if="!current">
      <h2>결과</h2>
      학습 시작을 누르면 손실 곡선과 마지막 값이 나타납니다.
    </section>
    <section v-else id="deep-result">
      <h2>결과</h2>
      <p class="warning" v-if="link !== current.url">아래 결과는 이전 설정으로 실행한 값입니다.</p>
      <small>{{ current.title }}</small>
      <slot
        name="result"
        :training="training"
        :trace="trace"
        :labels="labels"
        :reading="training ? reading : null"
      />
    </section>
    <section v-if="current" id="prior">
      <h2>전후 비교</h2>
      <template v-if="previous"
        ><p>
          {{
            changed.map((k) => names[k] + ' ' + previous!.c[k] + ' → ' + current!.c[k]).join(' · ') ||
            '설정이 같아 결과도 같습니다.'
          }}
        </p>
        <p v-if="changed.length > 1">여러 값을 함께 바꿔 어느 것 때문인지 나눌 수 없습니다.</p>
        <div class="pair">
          <Chart
            :title="reg ? '검증 손실' : '손실'"
            :log="!reg"
            :axis="reg ? '에폭' : '갱신 횟수'"
            :start="reg ? 1 : 0"
            :labels="['전', '후']"
            :series="[previous.loss, current.loss]"
          />
          <Chart
            v-if="previous.positions && current.positions"
            title="갱신에 따른 w의 위치"
            :series="[previous.positions, current.positions]"
            :labels="['전', '후']"
          />
          <table class="comparison">
            <thead>
              <tr>
                <th>지표</th>
                <th>전</th>
                <th>후</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(name, i) in comparisonLabels" :key="name">
                <th>{{ name }}</th>
                <td v-for="r in [previous, current]" :key="r.id">
                  {{ comparisonValue(r, i) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>{{ reg ? paired : optReading }}</p></template
      >
      <p v-else>같은 문제를 한 번 더 학습하면 이전 결과와 비교합니다.</p>
      <button @click="$emit('history')">실행 기록에서 고르기</button>
    </section> </Layout
  ><slot name="more" :trace="trace" :groups="groups" />
  <details>
    <summary>PyTorch 코드 보기</summary>
    <p v-if="reg">Dropout을 쓰면 컴퓨터의 CPU 종류에 따라 결과가 조금 달라질 수 있습니다.</p>
    <Copy :source="python(reg, normalized)" />
  </details>
</template>
