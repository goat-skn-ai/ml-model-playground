<script setup lang="ts">
import { computed, ref, shallowRef, watch, onUnmounted } from 'vue'
import { closeCounts } from '../domain/paired'
import {
  settings,
  keys,
  names,
  url,
  drops,
  widths,
  decays,
  format as f,
  type Settings,
} from './settings'
import { methods } from './math'
import { python } from './code'
import type { Training, Trace } from './train'
import Chart from './Chart.vue'
import Boundary from './Boundary.vue'
import Opt from './Opt.vue'
import Together from './Together.vue'
import More from './More.vue'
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
  const w = (worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }))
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
      const records: Run[] = JSON.parse(localStorage.getItem('ml1:deep-runs') || '[]')
      previous.value = records.find(canCompare)
      // 08은 마지막 값과 식 하나의 이동 경로만 남긴다. 09는 점과 가중치를 저장하지 않는다.
      localStorage.setItem('ml1:deep-runs', JSON.stringify([current.value, ...records].slice(0, 50)))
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
  <section>
    <h2>알아보기</h2>
    <div class="split">
      <div v-if="reg">
        <p>
          정규화는 학습하기 쉽게 값의 범위를 맞추는 일입니다. 규제는 학습한 사례에 지나치게 맞추는
          과적합을 줄이는 방법입니다.
        </p>
        <p>
          Dropout은 학습 중 일부 뉴런을 무작위로 쉬게 합니다. 남은 출력은 1 ÷ (1 − 비율)배로 키웁니다.
          평가할 때는 모두 사용합니다.
        </p>
      </div>
      <div v-else>
        <p>
          손실은 예측이 정답에서 얼마나 벗어났는지 나타냅니다. 최적화 함수는 손실을 줄이기 위해 어떤
          방향으로 얼마나 움직일지 정합니다.
        </p>
        <p>
          기본 경사 하강법(SGD)은 기울기의 반대 방향으로 움직입니다. 학습률이 크면 한 번에 멀리 가지만
          최소점을 지나칠 수도 있습니다.
        </p>
      </div>
      <figure>
        <img
          :src="'./images/deep/' + (reg ? 'dropout' : 'steps') + '.svg'"
          :alt="reg ? '두 은닉층에서 일부 뉴런이 쉬는 모습' : '학습률별로 같은 출발점에서 이동한 위치'"
        />
      </figure>
    </div>
    <figure v-if="reg">
      <img
        :src="'./images/deep/boundaries.svg'"
        alt="같은 학습점에 맞춘 매끄러운 경계와 개별 점에 맞춰 구불거리는 경계"
      />
      <figcaption>이해를 돕기 위해 그린 그림입니다.</figcaption>
    </figure>
  </section>
  <section v-if="reg">
    <h2>데이터 · 반달 모양 점 600개</h2>
    <p>
      종류별 비율을 맞춰 학습 80개와 검증 520개로 나눴습니다. 적은 데이터에 큰 모델을 쓰면 사례를 외우기
      쉬워 과적합이 잘 보입니다. 두 입력은 학습점의 평균을 빼고 표준편차로 나눴습니다.
    </p>
    <Boundary />
    <p>
      입력 2개 → 은닉층 두 개 → 출력 2개 순입니다. 각 은닉층에서 음수를 0으로 바꾸는 ReLU와 Dropout을
      적용합니다. Adam으로 학습률 0.01을 사용하며 에폭마다 80개를 한 번에 학습합니다.
    </p>
  </section>
  <section v-else>
    <h2>문제 고르기</h2>
    <div class="controls-row">
      <button
        v-for="(label, key) in { scalar: '식 하나의 최소점 찾기', linear: '점 200개로 회귀 학습하기' }"
        :key="key"
        :disabled="busy"
        :aria-pressed="c.problem === key"
        @click="reset(key)"
      >
        {{ label }}
      </button>
    </div>
    <p>
      {{
        c.problem === 'scalar'
          ? 'L(w) = (w − 3)²에서 w를 −5로 놓고 시작합니다. 손실이 가장 작은 위치는 3입니다.'
          : '입력 3개에 각각 2, −1, 0.5를 곱해 더하고 편향 0.3과 작은 잡음을 더한 점입니다. 200개의 오차 제곱을 평균 낸 손실(MSE)을 줄입니다.'
      }}
    </p>
  </section>
  <section>
    <h2>값 바꾸기</h2>
    <fieldset class="inputs" :disabled="busy">
      <template v-if="reg">
        <label
          >Dropout 비율<select id="dropout" v-model.number="c.dropout">
            <option v-for="v in drops" :key="v">{{ v }}</option>
          </select></label
        >
        <label
          >weight decay · 가중치 규제<select id="decay" v-model.number="c.decay">
            <option v-for="v in decays" :key="v">{{ v }}</option>
          </select></label
        >
        <label
          >은닉층마다 쓸 뉴런 수<select id="hidden" v-model.number="c.hidden">
            <option v-for="v in widths" :key="v">{{ v }}</option>
          </select></label
        >
        <label
          >에폭 수<select id="epochs" v-model.number="c.epochs">
            <option v-for="i in 16" :key="i">{{ i * 50 }}</option>
          </select></label
        >
      </template>
      <template v-else
        ><label
          >방법<select id="method" v-model="c.method">
            <option v-for="m in methods" :key="m">{{ m }}</option>
          </select></label
        >
        <label
          >갱신 횟수 (1~100)<input
            id="steps"
            @change="c = normalized"
            type="number"
            min="1"
            max="100"
            v-model.number="c.steps"
        /></label>
        <label
          >학습률 (0.01~1.20)<input
            id="lr"
            @change="c = normalized"
            type="number"
            min=".01"
            max="1.2"
            step=".01"
            v-model.number="c.lr"
        /></label>
        <label
          >학습률 조절<input type="range" min=".01" max="1.2" step=".01" v-model.number="c.lr" /></label
      ></template>
    </fieldset>
    <div class="controls-row">
      <button v-if="!busy" class="primary" @click="start">학습 시작</button
      ><template v-else
        ><button @click="stop">학습 멈춤</button><progress :max="c.epochs" :value="progress" /><span
          >{{ progress }} / {{ c.epochs }} ·
          {{ progress ? '약 ' + seconds + '초 남음' : '계산 중' }}</span
        ></template
      ><button :disabled="busy" @click="reset(c.problem)">처음 설정으로</button
      ><a :href="link">현재 설정 링크</a>
    </div>
    <p role="status">{{ notice }}</p>
  </section>
  <section v-if="current" id="deep-result">
    <h2>결과</h2>
    <p class="warning" v-if="link !== current.url">아래 결과는 이전 설정으로 실행한 값입니다.</p>
    <small>{{ current.title }}</small>
    <template v-if="training"
      ><table class="metrics">
        <thead>
          <tr>
            <th>시점</th>
            <th>에폭</th>
            <th v-for="l in labels.slice(0, 4)" :key="l">{{ l }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(i, j) in [training.best, training.history.length - 1]" :key="j">
            <th>{{ j ? '마지막' : '검증 손실 최저' }}</th>
            <td>{{ i + 1 }}</td>
            <td v-for="(v, k) in training.history[i]" :key="k">{{ f(v) }}</td>
          </tr>
        </tbody>
      </table>
      <p class="notice">{{ reading }}</p>
      <div class="pair">
        <Chart
          title="손실 · 원은 검증 최저점"
          :start="1"
          axis="에폭"
          :mark="training.best"
          :labels="['학습', '검증']"
          :series="[0, 2].map((i) => training!.history.map((row) => row[i]))"
        /><Boundary :grid="training.grid" />
      </div>
      <p>
        시드 42 한 번의 결과입니다. 시드가 달라지면 값도 달라질 수 있습니다. 검증 손실로 고른 설정의 최종
        성능은 따로 남겨 둔 테스트 데이터로 확인해야 합니다. 이 화면에는 테스트 데이터가 없습니다.
      </p></template
    >
    <Opt v-if="trace" :trace="trace" />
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
  </section>
  <Together v-if="trace" :trace="trace" :groups="groups" />
  <More v-if="reg" />
  <details>
    <summary>PyTorch 코드 보기</summary>
    <p v-if="reg">Dropout을 쓰면 컴퓨터의 CPU 종류에 따라 결과가 조금 달라질 수 있습니다.</p>
    <Copy :source="python(reg, normalized)" />
  </details>
</template>
