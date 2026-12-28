<script setup lang="ts">
import { vPlot } from './measure'
import { computed, ref, shallowRef, onUnmounted } from 'vue'
import { format as f, minus } from './settings'
import { closeCounts } from '../domain/paired'

import Lesson from './Lesson.vue'
import Chart from './Chart.vue'
import Slide from './Slide.vue'
import { options, range } from './options'
import { record } from './records'
import { shapes, evaluate, type Fit } from './output'
import code from './output.py?raw'
defineProps<{ hash: string }>()
defineEmits(['history'])
const problems = ['회귀 · 점 100개', '이진 분류 · 유방암', '다중 분류 · 붓꽃'],
  rates = [0.001, 0.01, 0.1],
  epochs = [3000, 300, 100]
const init = Number(new URLSearchParams(location.hash.split('?')[1]).get('problem'))
const { c, link, reset } = options(
  { problem: 0, lr: 0.01, epochs: epochs[init] ?? 3000, threshold: 0.5 },
  { problem: [0, 1, 2], lr: rates, epochs: range(1, 3000), threshold: range(0.05, 0.95, 0.05) },
)
const source = computed(() =>
  code.replace('0, 0.01, 3000, 0.5', [c.problem, c.lr, c.epochs, c.threshold].join(', ')),
)
const dataset = computed(() =>
  c.problem === 1
    ? {
        name: '유방암',
        url: 'https://archive.ics.uci.edu/dataset/17/breast+cancer+wisconsin+diagnostic',
        source:
          'Wolberg, Mangasarian, Street, Street(1995), UCI Machine Learning Repository, CC BY 4.0 · scikit-learn에 들어 있는 데이터를 사용',
      }
    : {
        name: '붓꽃',
        url: 'https://archive.ics.uci.edu/dataset/53/iris',
        source:
          'R. A. Fisher(1936), UCI Machine Learning Repository, CC BY 4.0 · scikit-learn에 들어 있는 데이터를 사용',
      },
)
type Run = {
  correct?: number[]
  id: number
  url: string
  title: string
  c: typeof c
  loss: number[]
  values: number[]
}
const current = shallowRef<Run>(),
  previous = shallowRef<Run>(),
  fit = shallowRef<Fit>(),
  index = ref(0)
const busy = ref(false),
  progress = ref(0),
  seconds = ref(0),
  notice = ref('')
const problem = computed(() => current.value?.c.problem ?? 0)
const threshold = computed(() =>
  c.problem === problem.value ? c.threshold : current.value!.c.threshold,
)
const row = computed(() => fit.value!.rows[index.value])
const stats = computed(() => evaluate(fit.value!.rows, problem.value, threshold.value))
const values = computed(() =>
  problem.value === 0
    ? [fit.value!.loss.at(-1)!]
    : [
        fit.value!.loss.at(-1)!,
        stats.value.accuracy,
        stats.value.errors,
        stats.value.missed,
        stats.value.other,
      ],
)
const labels = computed(() =>
  ['마지막 손실', '정확도', '틀린 건수', '악성 놓침', '반대 오류'].slice(0, [1, 5, 3][problem.value]),
)
const fields = { lr: '학습률', epochs: '에폭 수', threshold: '기준값' }
const changed = computed(() =>
  (Object.keys(fields) as (keyof typeof fields)[])
    .filter((k) => k !== 'threshold' || problem.value === 1)
    .flatMap((k) => {
      const a = previous.value!.c[k],
        b = k === 'threshold' ? threshold.value : current.value!.c[k]
      return a === b ? [] : [fields[k] + ' ' + a + ' → ' + b]
    }),
)
const probability = (v: number) => (v >= 0.99995 ? '1에 가까움' : f(v))
const correct = computed(() => fit.value!.rows.map((r, i) => +(stats.value.pred[i] === r.target)))
const paired = computed(() => {
  const base = previous.value ?? current.value
  const before = base?.correct
  if (!before) return ''
  const a = before.filter((v, i) => v && !correct.value[i]).length,
    b = correct.value.filter((v, i) => v && !before[i]).length
  const same = base.c.lr === current.value!.c.lr && base.c.epochs === current.value!.c.epochs
  return (
    (!previous.value
      ? ''
      : same && base.c.threshold !== threshold.value
        ? '같은 학습 조건에서 기준값만 다릅니다. '
        : '다시 학습한 두 결과를 비교합니다. ') +
    '같은 테스트 데이터 중 전에는 맞히고 지금은 틀린 건 ' +
    a +
    '건, 지금만 맞힌 건 ' +
    b +
    '건입니다. 정확도는 ' +
    (a === b ? '같습니다.' : closeCounts(a, b) ? '비슷합니다.' : a < b ? '올랐습니다.' : '내렸습니다.')
  )
})
function changeEpoch(e: Event) {
  const el = e.target as HTMLInputElement,
    n = el.valueAsNumber
  c.epochs = Number.isFinite(n) && n >= 1 && n <= 3000 ? Math.round(n) : epochs[c.problem]
  el.value = String(c.epochs)
}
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
    r.url.startsWith('#/deep-learning/output-layer?') &&
    r.c.problem === problem.value
  )
}
function choose(r: Run) {
  previous.value = r
  document.getElementById('prior')?.scrollIntoView()
}
defineExpose({ canCompare, choose })
function start() {
  stop()
  const cfg = { ...c },
    started = performance.now()
  const w = (worker = new Worker(new URL('./output.worker.ts', import.meta.url), { type: 'module' }))
  busy.value = true
  notice.value = ''
  progress.value = seconds.value = 0
  w.onerror = () => {
    stop()
    notice.value = '계산을 마치지 못했습니다. 다시 시도해 주세요.'
  }
  w.onmessage = ({ data }) => {
    if (worker !== w) return
    if (data.epoch) {
      progress.value = data.epoch
      seconds.value = Math.ceil(((performance.now() - started) / 1000) * (cfg.epochs / data.epoch - 1))
      return
    }
    stop()
    if (data.diverged) {
      notice.value = '손실이 너무 커져 계산 범위를 넘었습니다.'
      return
    }
    index.value = 0
    fit.value = data
    const run: Run = {
      id: Date.now(),
      url: link.value,
      c: cfg,
      loss: data.loss,
      values: [] as number[],
      title:
        '04 ' +
        problems[cfg.problem] +
        ' · 학습률 ' +
        cfg.lr +
        ' · ' +
        cfg.epochs +
        '에폭' +
        (cfg.problem === 1 ? ' · 기준값 ' + cfg.threshold : ''),
    }
    current.value = run
    run.values = values.value
    if (cfg.problem) run.correct = correct.value
    try {
      previous.value = record(run, canCompare)
    } catch {
      previous.value = undefined
      notice.value = '기록을 저장할 수 없습니다.'
    }
  }
  w.postMessage(cfg)
}
const plot = computed(() => {
  const all = fit.value!.rows.flatMap((r) => [r.target, r.z[0]])
  const low = Math.floor(Math.min(...all) / 5) * 5,
    high = Math.ceil(Math.max(...all) / 5) * 5
  return { ticks: range(low, high, 5), x: (v: number) => 50 + (260 * (v - low)) / (high - low) }
})
function onreset() {
  reset()
  c.epochs = 3000
}
function changeProblem() {
  c.epochs = epochs[c.problem]
  c.threshold = 0.5
}
</script>
<template>
  <Lesson
    :source="source"
    :link="link"
    :busy="busy"
    :flow="[
      '출력층',
      ...[['숫자 그대로'], ['시그모이드', '기준값과 비교'], ['Softmax', '가장 큰 확률']][c.problem],
      '예측',
    ]"
    @reset="onreset"
  >
    <template #intro
      ><p>
        출력층은 예측에 쓸 값을 내는 마지막 층입니다. 회귀는 숫자를 그대로 쓰고, 이진 분류는 점수 하나를
        확률로 바꿉니다. 다중 분류는 종류마다 점수를 냅니다.
      </p>
      <p>
        구조는 {{ shapes[c.problem].join(' → ') }}입니다. 은닉층에 ReLU를 쓰고 기울기로 값을 고치는
        방법인 Adam을 사용합니다. 손실은 값을 고치기 직전에 잽니다.
      </p>
      <p v-if="!c.problem">
        입력 두 개에 각각 3과 2를 곱해 더한 뒤 5와 잡음을 더했습니다. 시드 42로 점을 만든 뒤 모델을
        만듭니다.
      </p>
      <p v-else>
        종류별 비율을 맞춰 20%를 테스트용으로 남기고 학습 데이터로 표준화했습니다. 모델을 만들기 직전에
        시드를 42로 다시 정해 노트북과 손실이 조금 다를 수 있습니다.<br /><small
          ><a :href="dataset.url">{{ dataset.name }} 출처</a> · {{ dataset.source }}</small
        >
      </p></template
    >
    <template #controls
      ><label
        >문제<select v-model.number="c.problem" @change="changeProblem">
          <option v-for="(s, i) in problems" :value="i">{{ s }}</option>
        </select></label
      ><label
        >학습률<select v-model.number="c.lr">
          <option v-for="v in rates">{{ v }}</option>
        </select></label
      ><label
        >에폭 수 (1~3000)<input
          type="number"
          min="1"
          max="3000"
          :value="c.epochs"
          @change="changeEpoch" /></label
      ><Slide label="에폭 수 조절" :min="1" :max="3000" :step="1" v-model="c.epochs" />
      <Slide
        v-if="c.problem === 1"
        label="기준값"
        :min="0.05"
        :max="0.95"
        :step="0.05"
        v-model="c.threshold"
    /></template>
    <template #train
      ><div class="controls-row">
        <button v-if="!busy" class="primary" @click="start">학습 시작</button
        ><template v-else
          ><button @click="stop">학습 멈춤</button><progress :value="progress" :max="c.epochs" />{{
            progress
          }}
          / {{ c.epochs }} · 약 {{ seconds }}초 남음</template
        >
      </div>
      <p role="status">{{ notice }}</p></template
    >
    <p v-if="!current || !fit">
      학습 시작을 누르면 손실 곡선과 한 건씩 살펴볼 수 있는 예측 결과가 나옵니다.
    </p>
    <template v-else>
      <p
        v-if="problem !== c.problem || current.c.lr !== c.lr || current.c.epochs !== c.epochs"
        class="warning"
      >
        아래 결과는 이전 설정으로 실행한 값입니다.
      </p>
      <small>{{ current.title.split(' · 기준값')[0] }}</small>
      <p class="notice">
        마지막 손실 {{ f(values[0]) }} ·
        <template v-if="problem"
          >테스트 {{ fit.rows.length }}건 중 {{ stats.errors }}건을 틀렸습니다. 정확도는
          {{ stats.accuracy.toFixed(4) }}입니다.</template
        ><template v-else
          >실제값과 예측값이 같으면 점이 대각선 위에 놓입니다. 학습에 쓴 100건을 그대로
          확인합니다.</template
        >
      </p>
      <template v-if="problem === 1"
        ><p>
          0은 악성, 1은 악성이 아닌 종양입니다. 기준값 {{ threshold }}에서 악성인데 아니라고 한 수는
          {{ stats.missed }}건, 악성이 아닌데 악성이라고 한 수는 {{ stats.other }}건입니다.
        </p>
        <p>
          기준값만 바꾸면 점수는 그대로 두고 예측을 다시 정합니다. 실제 기준은 검증 데이터로 정합니다.
        </p></template
      >
      <label
        >데이터 한 건
        <select v-model.number="index">
          <option v-for="(_, i) in fit.rows" :value="i">{{ i + 1 }}번</option>
        </select></label
      >
      <p>
        점수 {{ row.z.map(f).join(' · ') }}
        <template v-if="problem"
          >→ {{ problem === 1 ? '시그모이드로 구한 악성이 아닐 확률' : 'Softmax 확률' }}
          {{ row.p.map(probability).join(' · ') }} →
          {{ problem === 1 ? '기준값 ' + threshold + ' 이상이면 1' : '가장 큰 확률의 번호' }}</template
        >
        → 예측 {{ problem ? stats.pred[index] : f(row.z[0]) }} · 정답
        {{ problem ? row.target : f(row.target) }}
      </p>
      <Chart
        title="학습 손실"
        :log="!!problem"
        :series="[fit.loss]"
        :start="1"
        axis="에폭"
        :labels="[]"
      />
      <figure v-if="!problem" class="graph" style="max-width: 460px">
        <figcaption>실제값과 예측값 · 큰 원은 선택한 점</figcaption>
        <svg v-plot viewBox="0 0 360 365">
          <path d="M50 50V310H310M50 310L310 50" fill="none" stroke="var(--sub)" />
          <g v-for="t in plot.ticks">
            <text :x="plot.x(t)" y="331" text-anchor="middle">{{ minus(t) }}</text>
            <text x="35" :y="365 - plot.x(t)" text-anchor="end">{{ minus(t) }}</text>
          </g>
          <text x="18" y="24">예측값</text>
          <text x="160" y="355">실제값</text>
          <circle
            v-for="(r, i) in fit.rows"
            :cx="plot.x(r.target)"
            :cy="360 - plot.x(r.z[0])"
            :r="i === index ? 7 : 3"
            :fill="i === index ? 'var(--c1)' : 'var(--c0)'"
          />
        </svg>
      </figure>
    </template>
    <template #prior
      ><section id="prior" v-if="current">
        <h2>전후 비교</h2>
        <p v-if="problem === 1 && threshold !== current.c.threshold">
          현재 학습 결과에서 기준값만 {{ current.c.threshold }}에서 {{ threshold }}로 바꿨습니다. 다시
          학습하지 않았습니다. {{ !previous ? paired : '' }}
        </p>
        <template v-if="previous"
          ><p>{{ changed.join(' · ') || '설정이 같아 결과도 같습니다.' }}</p>
          <p v-if="problem">{{ paired }}</p>
          <p v-if="changed.length > 1">여러 값을 함께 바꿔 어느 것 때문인지 나눌 수 없습니다.</p>
          <Chart
            title="학습 손실"
            :log="!!problem"
            axis="에폭"
            :start="1"
            :series="[previous.loss, current.loss]"
            :labels="['전', '후']"
          />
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
                <td v-for="v in [previous.values, values]">{{ i < 2 ? f(v[i]) : v[i] }}</td>
              </tr>
            </tbody>
          </table></template
        >
        <p v-else>같은 문제를 한 번 더 학습하면 이전 결과와 비교합니다.</p>
        <button @click="$emit('history')">실행 기록에서 고르기</button>
      </section></template
    >
    <template #more
      ><h3>출력층과 손실함수의 짝</h3>
      <p>
        B는 배치 크기입니다. BCE는 이진 교차 엔트로피입니다. 모델에 시그모이드를 넣고 BCEWithLogitsLoss를
        쓰면 시그모이드가 두 번 적용됩니다.
      </p>
      <div class="scroll-table">
        <table>
          <thead>
            <tr>
              <th>문제</th>
              <th>모델의 마지막</th>
              <th>손실함수</th>
              <th>정답</th>
              <th>예측</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="r in [
                ['회귀', 'Linear 1개', 'MSELoss', 'float32 (B, 1)', '그대로'],
                [
                  '이진 분류',
                  'Linear 1개 → 시그모이드',
                  'BCELoss',
                  'float32 (B, 1)',
                  '확률 0.5 이상이면 1',
                ],
                ['이진 분류', 'Linear 1개', 'BCEWithLogitsLoss', 'float32 (B, 1)', '점수 0 이상이면 1'],
                ['다중 분류', 'Linear 종류별 1개', 'CrossEntropyLoss', 'long (B,)', '최고 점수 번호'],
              ]"
            >
              <td v-for="s in r">{{ s }}</td>
            </tr>
          </tbody>
        </table>
      </div></template
    >
  </Lesson>
</template>
