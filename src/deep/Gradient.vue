<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Training from './Training.vue'
import Slide from './Slide.vue'
import Chart from './Chart.vue'
import { options, range } from './options'
import { square } from './steps'
import { format, power, minus, factor } from './settings'
import { vPlot } from './measure'
import points from './line.json'
import py from './gradient.py?raw'
import type { fitLine } from './line'
defineProps<{ hash: string }>()
defineEmits(['history'])
const training = ref(),
  worker = () => new Worker(new URL('./line.worker.ts', import.meta.url), { type: 'module' })
defineExpose({
  canCompare: (r: unknown) => training.value?.canCompare(r),
  choose: (r: unknown) => training.value.choose(r),
})
const rates = [0.001, 0.005, 0.01, 0.02, 0.03],
  { c, link, reset } = options(
    { mode: 0, start: 4, lr: 0.1, count: 20, batch: 100, rate: 0.01, epochs: 200 },
    {
      mode: [0, 1],
      start: range(-5, 5, 0.1),
      lr: range(0.01, 1.1, 0.01),
      count: range(1, 50),
      batch: [100, 16, 1],
      rate: rates,
      epochs: range(1, 200),
    },
  )
const rows = computed(() => square(c.start, c.lr, c.count)),
  step = ref(0)
watch(rows, () => (step.value = 0))
const point = computed(() => rows.value[step.value]),
  span = computed(() => Math.max(5, Math.ceil(Math.abs(point.value.x) * 1.2)))
const axis = computed(() => range(-100, 100).map((i) => (span.value * i) / 100))
const source = computed(() =>
  c.mode
    ? py.replace('100, 0.01, 200', [c.batch, c.rate, c.epochs].join(', '))
    : `import torch

x = torch.tensor(${c.start}, dtype=torch.float64, requires_grad=True)
lr = ${c.lr}
for i in range(${c.count + 1}):
    x.grad = None
    y = x ** 2
    y.backward()
    print(i, x.item(), y.item(), x.grad.item())
    if i < ${c.count}:
        with torch.no_grad():
            x -= lr * x.grad`,
)
const metrics = (r: ReturnType<typeof fitLine>) => [r.mse, r.total]
const num = (n: number) =>
  Math.abs(n) < 1e-6 && n !== 0
    ? n
        .toExponential(2)
        .split('e')
        .map((v, i) => (i ? power(+v) : minus(v)))
        .join(' × ')
    : Math.abs(n) >= 1e6
      ? format(n)
      : minus(+n.toFixed(6))
</script>
<template>
  <Training
    ref="training"
    :source
    :link
    :enabled="!!c.mode"
    :config="c"
    :worker
    :metrics
    :start="1"
    :labels="['전체 MSE', '갱신 횟수']"
    :fields="{ batch: '배치 크기', rate: '학습률', epochs: '에폭 수' }"
    :title="'06 직선 · 배치 ' + c.batch + ' · 학습률 ' + c.rate + ' · ' + c.epochs + '에폭'"
    :flow="['현재 위치', '기울기 계산', '반대 방향으로 이동']"
    @reset="reset"
    @history="$emit('history')"
  >
    <template #intro
      ><p>
        미분으로 곡선의 한 점에서 접선의 기울기를 구합니다. 기울기에 학습률을 곱한 만큼 현재 값에서 빼는
        방법을 경사 하강법이라고 합니다.
      </p>
      <p>
        직선 맞추기에서는 점 100개를 한꺼번에 쓰거나 작은 묶음인 미니배치로 나눠 가중치와 편향을
        고칩니다.
      </p></template
    >
    <template #controls
      ><label
        >문제<select v-model.number="c.mode">
          <option value="0">곡선 위에서 내려가기</option>
          <option value="1">점 100개로 직선 맞추기</option>
        </select></label
      >
      <template v-if="!c.mode"
        ><Slide label="시작 위치" v-model="c.start" :min="-5" :max="5" /><Slide
          label="학습률"
          v-model="c.lr"
          :min="0.01"
          :max="1.1"
          :step="0.01" /><Slide label="갱신 횟수" v-model="c.count" :min="1" :max="50" :step="1"
      /></template>
      <template v-else
        ><label
          >배치 크기<select v-model.number="c.batch">
            <option v-for="v in [100, 16, 1]" :value="v">{{ v === 100 ? '전체 100' : v }}</option>
          </select></label
        ><label
          >학습률<select v-model.number="c.rate">
            <option v-for="v in rates">{{ v }}</option>
          </select></label
        ><Slide label="에폭 수" v-model="c.epochs" :min="1" :max="200" :step="1" /><small
          >SGD로 한 에폭에 {{ Math.floor(100 / c.batch) }}번 갱신합니다.
          {{ c.batch === 16 ? '마지막 4개는 제외합니다.' : '' }}</small
        ></template
      ></template
    >
    <template #instant>
      <div class="step-picker">
        <label for="update-index"
          >살펴볼 갱신 번호 · <b>{{ step }}</b></label
        >
        <button :disabled="step === 0" @click="step--">이전</button>
        <input id="update-index" type="range" v-model.number="step" min="0" :max="c.count" />
        <button :disabled="step === c.count" @click="step++">다음</button>
      </div>
      <p class="notice">
        현재 위치 x = {{ num(point.x) }} · 기울기 2x = {{ num(point.g) }}<br />
        {{
          !c.start
            ? '처음부터 최소점에 있습니다.'
            : c.lr === 1
              ? '같은 거리를 두고 양쪽을 오갑니다.'
              : c.lr > 1
                ? '최소점을 지나 더 멀어지며 발산합니다.'
                : c.lr === 0.5
                  ? '한 번에 최소점에 도착합니다.'
                  : c.lr > 0.5
                    ? '양쪽을 오가며 0에 가까워집니다.'
                    : '한쪽에서 0에 가까워집니다.'
        }}
      </p>
      <p v-if="step < c.count">
        다음 x = {{ num(point.x) }} − {{ c.lr }} × {{ factor(num(point.g)) }} ≈
        {{ num(rows[step + 1].x) }}
      </p>
      <div class="pair">
        <Chart
          title="곡선과 현재 위치의 접선"
          axis="x"
          :series="[
            axis.map((x) => x * x),
            axis.map((x) => (Math.abs(x - point.x) <= span * 0.38 ? point.g * x - point.y : Number.NaN)),
          ]"
          :start="-span"
          :step="span / 100"
          :mark="100 + (100 * point.x) / span"
          :mark-value="point.y"
          :labels="['f(x) = x²', '접선']"
        /><Chart
          title="갱신에 따른 함수값"
          :series="[rows.map((r) => r.y)]"
          :labels="['f(x)']"
          :mark="step"
        />
      </div>
      <details>
        <summary>갱신표 보기</summary>
        <div class="scroll-table">
          <table>
            <thead>
              <tr>
                <th>갱신</th>
                <th>x</th>
                <th>f(x)</th>
                <th>기울기</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in rows" :class="{ notice: i === step }">
                <th>{{ i }}</th>
                <td v-for="v in [r.x, r.y, r.g]">{{ num(v) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </template>
    <template #default="{ r, cfg }">
      <p class="notice" v-if="r.diverged">손실이 발산해 계산 범위를 넘었습니다. 학습률을 낮춰 보세요.</p>
      <template v-else
        ><p class="notice">
          {{ cfg.epochs }}에폭 동안 {{ r.total }}번 갱신했습니다. 점 100개로 구한 전체 MSE는
          {{ num(r.mse) }}입니다. 마지막 갱신 직전에는 점 {{ cfg.batch }}개로 손실을 구했습니다.
          {{ cfg.batch === 1 ? '한 점의 손실만 보고 직선이 잘 맞는지 판단할 수 없습니다.' : '' }}
        </p>
        <p>가중치 {{ num(r.weights.at(-1)!) }} · 편향 {{ num(r.bias.at(-1)!) }}</p>
        <figure class="graph" style="max-width: 660px">
          <figcaption>점 100개와 학습한 직선 · y = 3x + 1에 잡음을 더한 데이터</figcaption>
          <svg v-plot viewBox="0 0 480 300" role="img" aria-label="점 100개와 학습한 직선">
            <path d="M54 20V230H439" fill="none" stroke="currentColor" />
            <g v-for="v in [0, 10, 20, 30]" :transform="'translate(54,' + (230 - 6 * v) + ')'">
              <path d="M-5 0H0" stroke="currentColor" />
              <text x="-10" dominant-baseline="central" text-anchor="end">{{ v }}</text>
            </g>
            <g v-for="v in [0, 5, 10]" :transform="'translate(' + (54 + 38.5 * v) + ',230)'">
              <path d="M0 0V5" stroke="currentColor" />
              <text y="8" dominant-baseline="hanging" text-anchor="middle">{{ v }}</text>
            </g>
            <circle
              v-for="(x, i) in points[0]"
              :cx="54 + 38.5 * x"
              :cy="230 - points[1][i] * 6"
              r="3"
              fill="var(--c0)"
            />
            <svg x="54" y="20" width="385" height="222" viewBox="0 0 385 222" overflow="hidden">
              <line
                x1="0"
                x2="385"
                :y1="210 - r.bias.at(-1)! * 6"
                :y2="210 - (10 * r.weights.at(-1)! + r.bias.at(-1)!) * 6"
                stroke="var(--c1)"
                stroke-width="3"
              />
            </svg>
            <text x="25" y="28">y</text>
            <text x="455" y="230">x</text>
          </svg>
          <small
            v-if="
              [r.bias.at(-1)!, 10 * r.weights.at(-1)! + r.bias.at(-1)!].some((y) => y < -2 || y > 35)
            "
            >그림 범위를 벗어난 직선 부분은 보이지 않습니다.</small
          >
        </figure>
        <div class="pair">
          <Chart
            title="가중치 변화"
            :series="[r.weights, [...r.weights].fill(3)]"
            :labels="['가중치', '잡음을 넣기 전의 값 3']"
          /><Chart
            title="편향 변화"
            :series="[r.bias, [...r.bias].fill(1)]"
            :labels="['편향', '잡음을 넣기 전의 값 1']"
          /></div
      ></template>
      <p>처음 세 번까지의 손실 · {{ r.loss.slice(0, 3).map(num).join(' → ') }}</p>
      <Chart title="갱신 직전의 배치 손실" :series="[r.loss]" :start="1" :labels="['MSE']" log />
    </template>
    <template #more
      ><p>
        수치 미분은 가까운 두 점 사이의 기울기로 미분값을 어림합니다. x = 4에서 간격을 0.0001로 잡으면
        중앙 차분은 7.999999999999119, 전진은 8.00009999998963, 후진은 7.9999000000086085입니다. 정확한
        기울기는 8입니다.
      </p>
      <p>
        연쇄 법칙으로 (3x+5)²을 미분하면 2(3x+5) × 3입니다. x = 4이면 102입니다. 편미분은 편향을 고정하고
        가중치만 바꿀 때처럼 한 값에 대한 기울기만 구합니다.
      </p>
      <p>
        노트북은 세 학습을 이어서 실행해 전체 MSE가 각각 0.2412, 0.2424, 0.2603입니다. 여기서는 매번 난수
        시드를 42로 다시 맞춰 배치 16과 1의 순서가 달라집니다. 같은 에폭이라도 갱신 횟수가 달라 순위를
        매기지 않습니다.
      </p></template
    >
  </Training>
</template>
<style scoped>
.step-picker {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.5rem 0.8rem;
}
.step-picker label {
  grid-column: 1/-1;
}
.step-picker input {
  width: 100%;
  min-width: 0;
  margin: 0;
}
</style>
