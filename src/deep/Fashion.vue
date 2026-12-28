<script setup lang="ts">
import { computed, shallowRef, ref, onUnmounted } from 'vue'
import { closeCounts } from '../domain/paired'
import { labelOffset, parameters, type FashionConfig, type FashionResult } from './fashion'
import { options, range } from './options'
import { record, fashionSummary } from './records'
import { units, format } from './settings'
import Chart from './Chart.vue'
import Slide from './Slide.vue'
import Lesson from './Lesson.vue'
import FashionMatrix from './FashionMatrix.vue'
import lecture from './fashion-class.json'
import python from './fashion.py?raw'
defineEmits(['history'])
const names = [
  '티셔츠 (T-shirt/top)',
  '바지 (Trouser)',
  '풀오버 (Pullover)',
  '원피스 (Dress)',
  '코트 (Coat)',
  '샌들 (Sandal)',
  '셔츠 (Shirt)',
  '운동화 (Sneaker)',
  '가방 (Bag)',
  '앵클부츠 (Ankle boot)',
]
const choices = {
  size: [500, 1000],
  k: [4, 8, 16],
  lr: [0.001, 0.003, 0.01, 0.03],
  dropout: [0, 0.2, 0.3, 0.5],
}
const fields = {
  size: '학습 이미지 수',
  k: '첫 합성곱의 필터 수',
  lr: '학습률',
  dropout: 'Dropout 비율',
  epochs: '에폭 수',
}
const { c, link, reset } = options(
  { size: 1000, k: 8, lr: 0.003, dropout: 0, epochs: 5 },
  { ...choices, epochs: range(1, 10) },
)
const path = new URL('./images/deep/fashion/pixels.bin', location.href).href
const source = computed(() =>
  python
    .replace('FASHION_URL', path)
    .replace('1000, 8, 0.003, 0, 5', [c.size, c.k, c.lr, c.dropout, c.epochs].join(', ')),
)
const raw = shallowRef<Uint8Array>(),
  loading = ref(false),
  supported = typeof DecompressionStream !== 'undefined'
const controller = new AbortController()
async function load() {
  loading.value = true
  try {
    const res = await fetch(path, { signal: controller.signal })
    if (!res.ok || !res.body) throw Error()
    const bytes = new Uint8Array(
      await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
    )
    if (bytes.length !== labelOffset + 2000) throw Error()
    raw.value = bytes
  } catch {
    raw.value = undefined
  } finally {
    loading.value = false
  }
}
if (supported) load()
type Run = {
  id: number
  title: string
  url: string
  c: FashionConfig
  loss: number[]
  accuracy: number[]
  best: number
  correct: number[]
  summary: string
}
const result = shallowRef<FashionResult>(),
  current = shallowRef<Run>(),
  previous = shallowRef<Run>()
const progress = ref(0),
  seconds = ref(0),
  busy = ref(false),
  message = ref('')
function canCompare(run: Run) {
  return (
    !!current.value && run.id !== current.value.id && run.url.split('?')[0] === link.value.split('?')[0]
  )
}
function choose(run: Run) {
  previous.value = run
  document.getElementById('prior')?.scrollIntoView()
}
defineExpose({ canCompare, choose })
const changed = computed(() =>
  (Object.keys(fields) as (keyof FashionConfig)[])
    .filter((key) => previous.value!.c[key] !== current.value!.c[key])
    .map(
      (key) =>
        fields[key] +
        ' ' +
        previous.value!.c[key].toLocaleString('ko-KR') +
        ' → ' +
        current.value!.c[key].toLocaleString('ko-KR'),
    ),
)
const paired = computed(() => {
  const before = previous.value!.correct,
    after = current.value!.correct
  const a = before.filter((v, i) => v && !after[i]).length,
    b = after.filter((v, i) => v && !before[i]).length
  return (
    '검증 이미지 500장 중 전에는 맞히고 이번에는 틀린 그림이 ' +
    a +
    '장, 이번에만 맞힌 그림이 ' +
    b +
    '장입니다. ' +
    (closeCounts(a, b)
      ? '두 검증 정확도는 비슷합니다.'
      : '이번 검증 정확도가 더 ' + (a > b ? '낮습니다.' : '높습니다.'))
  )
})
let worker: Worker | undefined
function stop() {
  worker?.terminate()
  busy.value = false
  message.value = '학습을 멈췄습니다.'
}
onUnmounted(() => {
  controller.abort()
  stop()
})
function run() {
  const w = (worker = new Worker(new URL('./fashion.worker.ts', import.meta.url), { type: 'module' }))
  const start = performance.now(),
    config = { ...c },
    url = link.value
  progress.value = 0
  seconds.value = 0
  busy.value = true
  message.value = ''
  w.onerror = () => {
    stop()
    message.value = '학습을 마치지 못했습니다. 다시 시도해 주세요.'
  }
  w.onmessage = ({ data }: { data: number | FashionResult }) => {
    if (typeof data === 'number') {
      progress.value = Math.floor(data * 100)
      seconds.value = Math.ceil((((performance.now() - start) / 1000) * (1 - data)) / data)
      return
    }
    w.terminate()
    busy.value = false
    result.value = data
    const { history, best, correct } = data
    const accuracy = history.map((row) => row[3])
    const item = {
      id: Date.now(),
      url,
      c: config,
      title: units['fashion-mnist'],
      best,
      correct,
      loss: history.map((row) => row[2]),
      accuracy,
      summary: fashionSummary({ c: config, best, accuracy }),
    }
    current.value = item
    try {
      previous.value = record(item, canCompare)
    } catch {
      previous.value = undefined
      message.value = '실행 기록을 저장하지 못했습니다.'
    }
  }
  w.postMessage({ raw: raw.value, c: config })
}
const test = computed(() => {
  const matrix = names.map(() => names.map(() => 0)),
    errors: { index: number; actual: number; guess: number }[] = []
  result.value!.pred.forEach((guess, index) => {
    const actual = raw.value![labelOffset + 1500 + index]
    matrix[actual][guess]++
    if (actual !== guess) errors.push({ index, actual, guess })
  })
  return { matrix, errors }
})
const image = (i: number) => raw.value!.subarray(i * 784, (i + 1) * 784)
function draw(canvas: HTMLCanvasElement, { value }: { value: Uint8Array | Float32Array }) {
  const size = Math.sqrt(value.length)
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!,
    pic = ctx.createImageData(size, size)
  const min = value instanceof Uint8Array ? 0 : Math.min(...value),
    max = value instanceof Uint8Array ? 255 : Math.max(...value)
  value.forEach((v, i) => {
    const light = (255 * (v - min)) / (max - min || 1)
    pic.data.fill(light, i * 4, i * 4 + 3)
    pic.data[i * 4 + 3] = 255
  })
  ctx.putImageData(pic, 0, 0)
}
const vPixels = { mounted: draw, updated: draw }
</script>
<template>
  <Lesson
    :source
    :link
    :busy
    :flow="['흑백 그림', '합성곱과 풀링 두 번', '열 종류의 점수', '가장 높은 점수로 예측']"
    @reset="reset"
  >
    <template #intro>
      <p>
        옷과 신발, 가방이 담긴 28 × 28 흑백 그림입니다. 합성곱 신경망이 열 가지 종류를 얼마나 잘
        구분하는지 확인해 보세요.
      </p>
      <p>
        학습에는 종류마다 같은 수의 그림을 씁니다. 검증 500장으로 어느 에폭의 가중치를 쓸지 고르고 따로
        둔 테스트 500장으로 한 번 평가합니다.
      </p>
      <p>
        출처 · <a href="https://github.com/zalandoresearch/fashion-mnist">Fashion-MNIST, Zalando SE</a> ·
        <a href="./images/deep/fashion/LICENSE.txt" target="_blank" rel="noopener">MIT 이용 조건 전문</a>
      </p>
    </template>
    <template #controls>
      <label v-for="(values, key) in choices"
        >{{ fields[key]
        }}<select :id="key" v-model="c[key]">
          <option v-for="v in values" :value="v">{{ v.toLocaleString('ko-KR') }}</option>
        </select></label
      >
      <Slide label="에폭 수" :min="1" :max="10" :step="1" v-model="c.epochs" />
      <div>
        필터 {{ c.k }}개 → {{ c.k * 2 }}개 · 파라미터 {{ parameters(c.k).toLocaleString('ko-KR') }}개
      </div>
    </template>
    <template #train>
      <div class="controls-row" role="status">
        <span v-if="!supported"
          >이 브라우저에서는 그림 파일의 압축을 풀 수 없습니다. 최신 브라우저에서 열어 주세요.</span
        >
        <span v-else-if="loading">그림과 정답을 받는 중입니다.</span>
        <template v-else-if="!raw"
          >그림을 받지 못했습니다.<button @click="load">다시 받기</button></template
        >
        <button v-else-if="!busy" class="primary" @click="run">학습 시작</button>
        <template v-else
          ><button @click="stop">멈춤</button><progress :value="progress" max="100" />{{ progress }}% ·
          {{ seconds ? '약 ' + seconds + '초 남음' : '시간 계산 중' }}</template
        >
        <span v-if="message">{{ message }}</span>
      </div>
    </template>
    <template v-if="result && current">
      <p v-if="current.url !== link" class="warning">아래 결과는 이전 설정으로 실행한 값입니다.</p>
      <p>
        <b>{{ current.best }}에폭</b>에서 검증 손실이 {{ format(current.loss[current.best - 1]) }}로 가장
        낮았습니다. 이때 검증 정확도는 {{ format(current.accuracy[current.best - 1]) }}입니다.
      </p>
      <p>
        테스트 손실 {{ format(result.testLoss) }} · 정확도 {{ format(result.testAcc) }} · 500장 중
        {{ test.errors.length }}장 틀림
      </p>
      <div class="pair">
        <Chart
          v-for="i in [0, 1]"
          :title="i ? '정확도' : '손실'"
          axis="에폭"
          :start="1"
          :mark="current.best - 1"
          :series="[result.history.map((r) => r[i]), result.history.map((r) => r[i + 2])]"
          :labels="['학습', '검증']"
        />
      </div>
      <p>
        학습 점수는 가중치를 고치면서 잰 평균이고 검증 점수는 각 에폭이 끝나고 잰 값입니다. 검증 곡선의
        동그라미는 고른 에폭입니다.
      </p>
      <div class="scroll-table">
        <table class="metrics">
          <thead>
            <tr>
              <th>에폭</th>
              <th>학습 손실</th>
              <th>학습 정확도</th>
              <th>검증 손실</th>
              <th>검증 정확도</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in result.history">
              <th>{{ i + 1 }}</th>
              <td v-for="v in row">{{ format(v) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h3>읽는 법</h3>
      <div class="notice">
        열 종류 중 하나를 고르게 찍을 때 기대하는 정확도는 0.1입니다.
        <span v-if="current.accuracy.every((v) => v === 0.1)"
          >검증 정확도가
          {{ current.accuracy.length === 1 ? '0.1입니다.' : '0.1에 머물렀습니다.' }} 종류를 구분하는 법을
          학습하지 못했습니다.</span
        >
        <span v-else
          >고른 에폭에서는 검증 이미지 500장 중
          {{ Math.round(current.accuracy[current.best - 1] * 500) }}장을 맞혔습니다.</span
        >
        한 장 차이로 검증 정확도가 0.002 달라집니다.
        <span v-if="current.c.dropout"
          >학습할 때는 Dropout으로 일부 출력을 0으로 바꾸지만 검증할 때는 모두 씁니다. 그래서 학습
          정확도가 검증 정확도보다 낮을 수 있습니다.</span
        >
      </div>
      <FashionMatrix :matrix="test.matrix" :names />
      <h3>틀린 그림 · 테스트 순서로 최대 8장</h3>
      <div class="tiles">
        <div v-for="e in test.errors.slice(0, 8)">
          <canvas v-pixels="image(1500 + e.index)" :aria-label="'테스트 ' + (e.index + 1) + '번'" />정답
          {{ names[e.actual] }}<br />예측 {{ names[e.guess] }}
        </div>
      </div>
      <h3>한 그림에서 나온 특징 지도</h3>
      <p>두 번째 학습 그림 · {{ names[raw![labelOffset + 1]] }}</p>
      <canvas class="original" v-pixels="image(1)" aria-label="두 번째 학습 그림" />
      <p>
        ReLU를 거치기 전의 값입니다. 그림마다 가장 작은 값부터 가장 큰 값까지 밝기를 따로 맞췄습니다.
        밝은 곳이 분류의 근거라고 해석할 수는 없습니다.
      </p>
      <template v-for="(map, i) in result.maps"
        ><h4>{{ i ? '둘째 합성곱 · 14 × 14' : '첫째 합성곱 · 28 × 28' }}</h4>
        <div class="tiles features">
          <div v-for="j in current.c.k * (i + 1)">
            <canvas
              v-pixels="map.subarray((j - 1) * (i ? 196 : 784), j * (i ? 196 : 784))"
              :aria-label="'필터 ' + j"
            />필터 {{ j }}
          </div>
        </div></template
      >
    </template>
    <p v-else>학습 시작을 누르면 손실과 정확도의 변화, 틀린 그림과 특징 지도를 볼 수 있습니다.</p>
    <template #prior>
      <section v-if="current" id="prior">
        <h2>전후 비교</h2>
        <template v-if="previous"
          ><p>{{ changed.join(' · ') || '설정이 같아 결과도 같습니다.' }}</p>
          <p v-if="changed.length > 1">여러 값을 함께 바꿔 어느 것 때문인지 나눌 수 없습니다.</p>
          <Chart
            title="검증 손실"
            axis="에폭"
            :start="1"
            :series="[previous.loss, current.loss]"
            :labels="['전', '후']"
          />
          <table>
            <thead>
              <tr>
                <th>실행</th>
                <th>고른 에폭</th>
                <th>검증 손실</th>
                <th>검증 정확도</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(run, i) in [previous, current]">
                <th>{{ i ? '후' : '전' }}</th>
                <td>{{ run.best }}</td>
                <td>{{ format(run.loss[run.best - 1]) }}</td>
                <td>{{ format(run.accuracy[run.best - 1]) }}</td>
              </tr>
            </tbody>
          </table>
          <p v-if="changed.length">{{ paired }}</p>
        </template>
        <p v-else>다시 학습하면 이번 결과와 비교합니다.</p>
        <button @click="$emit('history')">실행 기록에서 고르기</button>
      </section>
      <section>
        <h2>수업 노트북에 저장된 실행 결과</h2>
        <p>
          60,000장을 학습 51,000장과 검증 9,000장으로 나눴습니다. 10에폭 중 검증 손실이 가장 낮은 7에폭의
          가중치로 테스트 10,000장을 평가했습니다.
        </p>
        <p>테스트 정확도 0.9225 · 손실 0.2231 · 10,000장 중 775장 틀림</p>
        <div class="scroll-table">
          <table class="metrics">
            <thead>
              <tr>
                <th>에폭</th>
                <th>학습 정확도</th>
                <th>학습 손실</th>
                <th>검증 정확도</th>
                <th>검증 손실</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, i) in lecture.rows">
                <th>{{ i + 1 }}</th>
                <td v-for="v in row">{{ v.toFixed(4) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <FashionMatrix :matrix="lecture.matrix" :names />
        <p>
          셔츠 1,000장 중 776장을 맞혔고 90장을 티셔츠로 예측했습니다. 왜 헷갈렸는지는 이 결과만으로 알
          수 없습니다.
        </p>
        <p>
          체험과 수업은 이미지 수, 모델 크기, 에폭 수와 평가에 쓴 이미지가 모두 달라 점수를 그대로
          비교하기 어렵습니다.
        </p>
      </section>
    </template>
    <template #more
      ><p>
        흑백 픽셀을 (픽셀 값 ÷ 255 − 0.5) ÷ 0.5로 바꿉니다. 3 × 3 합성곱 → ReLU → 2 × 2 최대 풀링을 두 번
        거치면 한 변이 28 → 14 → 7로 줄어듭니다.
      </p>
      <p>
        이를 펼친 뒤와 은닉층의 뉴런 32개가 ReLU를 거친 뒤에 같은 비율의 Dropout을 적용합니다. 마지막
        점수 10개로 교차 엔트로피 손실을 구하고 Adam으로 갱신합니다. 시드는 42입니다.
      </p>
      <p>
        수업은 필터 32개와 64개, 풀링 한 번, 파라미터 1,101,526개, 배치 128장입니다. 체험에서는 필터와
        은닉층 크기를 줄이고 풀링을 한 번 더 하며 32장씩 학습합니다.
      </p>
      <p>
        복사한 코드는 이 페이지에서 그림 파일을 받습니다. 계산 순서와 컴퓨터에 따라 특히 Dropout을 쓸 때
        결과가 달라질 수 있습니다.
      </p></template
    >
  </Lesson>
</template>
<style scoped>
.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
  gap: 1rem;
  font-size: 0.92rem;
}
.tiles.features {
  grid-template-columns: repeat(auto-fit, minmax(5.5rem, 1fr));
}
.tiles canvas,
.original {
  image-rendering: pixelated;
  max-width: 112px;
  border: 1px solid var(--edge);
  margin-bottom: 0.4rem;
}
</style>
