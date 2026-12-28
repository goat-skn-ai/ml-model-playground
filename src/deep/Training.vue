<script setup lang="ts" generic="T extends { loss: number[]; diverged?: boolean }">
import { computed, onUnmounted, ref, shallowRef } from 'vue'
import { record } from './records'
import { indices } from './sample'
import Chart from './Chart.vue'
import Lesson from './Lesson.vue'
import { format } from './settings'
type Config = Record<string, number>
type Run = {
  id: number
  url: string
  title: string
  c: Config
  loss: number[]
  indices: number[]
  summary: string
  values: number[]
  diverged?: boolean
}
const props = defineProps<{
  link: string
  source: string
  flow: string[]
  enabled: boolean
  config: Config
  fields: Record<string, string | ((value: number) => string)>
  title: string
  worker: () => Worker
  metrics: (result: T) => number[]
  labels: string[]
  axis?: string
  start?: number
}>()
defineEmits(['reset', 'history'])
const result = shallowRef<T>(),
  current = shallowRef<Run>(),
  previous = shallowRef<Run>(),
  busy = ref(false),
  progress = ref(0),
  message = ref('')
let worker: Worker | undefined
const settings = () => Object.fromEntries(Object.keys(props.fields).map((k) => [k, props.config[k]]))
const stale = computed(() => JSON.stringify(settings()) !== JSON.stringify(current.value?.c))
const changes = computed(() =>
  Object.keys(props.fields)
    .filter((k) => previous.value!.c[k] !== current.value!.c[k])
    .map((k) => {
      const field = props.fields[k],
        before = previous.value!.c[k],
        after = current.value!.c[k]
      return typeof field === 'string'
        ? field + ' ' + before + ' → ' + after
        : field(before) + ' → ' + field(after)
    }),
)
function canCompare(r: Run) {
  return (
    props.enabled &&
    !!current.value &&
    r.id !== current.value.id &&
    r.url.split('?')[0] === props.link.split('?')[0]
  )
}
function choose(r: Run) {
  previous.value = r
  document.getElementById('prior')?.scrollIntoView()
}
defineExpose({ canCompare, choose })
function stop() {
  worker?.terminate()
  busy.value = false
  message.value = '학습을 멈췄습니다.'
}
onUnmounted(stop)
function run() {
  const w = (worker = props.worker()),
    c = settings()
  busy.value = true
  message.value = ''
  progress.value = 0
  w.onerror = () => {
    stop()
    message.value = '학습을 마치지 못했습니다. 다시 시도해 주세요.'
  }
  w.onmessage = ({ data }: { data: number | T }) => {
    if (typeof data === 'number') {
      progress.value = Math.floor(data * 100)
      return
    }
    w.terminate()
    busy.value = false
    result.value = data
    const points = indices(data.loss, 512),
      values = props.metrics(data)
    const item = {
      id: Date.now(),
      title: props.title,
      url: props.link,
      c,
      indices: points,
      loss: points.map((i) => data.loss[i]),
      values,
      summary: data.diverged ? '발산으로 계산 범위 초과' : props.labels[0] + ' ' + format(values[0]),
      diverged: data.diverged,
    }
    current.value = item
    try {
      previous.value = record(item, canCompare)
    } catch {
      previous.value = undefined
      message.value = '실행 기록을 저장하지 못했습니다.'
    }
  }
  w.postMessage(c)
}
// 비교할 때도 각 점을 실제 갱신 횟수에 배치한다.
const prior = computed(() => {
  const a = previous.value!,
    s: number[] = []
  a.indices.forEach((end, i) => {
    const start = a.indices[i - 1] ?? 0
    for (let j = start + 1; j < end; j++)
      s[j] = a.loss[i - 1] + ((a.loss[i] - a.loss[i - 1]) * (j - start)) / (end - start)
    s[end] = a.loss[i]
  })
  return s
})
</script>
<template>
  <Lesson :link :source :flow :busy @reset="$emit('reset')">
    <template #intro><slot name="intro" /></template>
    <template #controls><slot name="controls" /></template>
    <template #train
      ><div v-if="enabled" class="controls-row">
        <button v-if="!busy" class="primary" @click="run">학습 시작</button
        ><template v-else
          ><button @click="stop">멈춤</button> {{ progress }}% <progress :value="progress" max="100"
        /></template>
        <p v-if="message">{{ message }}</p>
      </div></template
    >
    <slot v-if="!enabled" name="instant" />
    <template v-else-if="result && current"
      ><p v-if="stale" class="warning">아래 결과는 이전 설정으로 실행한 값입니다.</p>
      <slot :r="result" :cfg="current.c"
    /></template>
    <p v-else>학습 시작을 누르면 손실 곡선과 {{ labels[0] }} 지표를 볼 수 있습니다.</p>
    <template #prior
      ><section v-if="enabled && current && result" id="prior">
        <h2>전후 비교</h2>
        <template v-if="previous"
          ><p>{{ changes.join(' · ') || '설정이 같아 결과도 같습니다.' }}</p>
          <p v-if="changes.length > 1">여러 값을 함께 바꿔 어느 것 때문인지 나눌 수 없습니다.</p>
          <Chart title="손실" log :start :axis :series="[prior, result.loss]" :labels="['전', '후']" />
          <table>
            <thead>
              <tr>
                <th>지표</th>
                <th>전</th>
                <th>후</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(l, i) in labels">
                <th>{{ l }}</th>
                <td v-for="v in [previous, current]">
                  {{
                    v.diverged
                      ? '발산'
                      : Number.isInteger(v.values[i])
                        ? v.values[i]
                        : format(v.values[i])
                  }}
                </td>
              </tr>
            </tbody>
          </table></template
        >
        <p v-else>같은 문제를 한 번 더 학습하면 이전 결과와 비교합니다.</p>
        <button @click="$emit('history')">실행 기록에서 고르기</button>
      </section></template
    >
    <template #more><slot name="more" /></template>
  </Lesson>
</template>
