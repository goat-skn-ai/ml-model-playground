<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Training from './Training.vue'
import Slide from './Slide.vue'
import Chart from './Chart.vue'
import { options, range } from './options'
import { pass } from './steps'
import { format, minus, factor } from './settings'
import py from './xor.py?raw'
import type { fitXor } from './xor'
defineProps<{ hash: string }>()
defineEmits(['history'])
const training = ref(),
  worker = () => new Worker(new URL('./xor.worker.ts', import.meta.url), { type: 'module' })
defineExpose({
  canCompare: (r: unknown) => training.value?.canCompare(r),
  choose: (r: unknown) => training.value.choose(r),
})
const values = range(-2, 2, 0.1),
  rates = [0.01, 0.05, 0.1, 0.5],
  keys = ['w1', 'b1', 'w2', 'b2'] as const
const { c, link, reset } = options(
  { mode: 0, w1: 0.5, b1: 0.1, w2: 0.8, b2: 0.2, rate: 0.1, lr: 0.05, steps: 1000, clear: 1 },
  {
    mode: [0, 1],
    w1: values,
    w2: values,
    b1: values,
    b2: values,
    rate: range(0.01, 1, 0.01),
    lr: rates,
    steps: range(100, 1000),
    clear: [0, 1],
  },
)
const labels = { w1: '가중치 w₁', b1: '편향 b₁', w2: '가중치 w₂', b2: '편향 b₂' }
const clearLabel = (clear: number) => (clear ? '이전 기울기 비움' : '비우지 않음')
const w = ref<number[]>([]),
  old = ref<number[]>([]),
  stage = ref(-1),
  round = ref(1)
const names = ['기울기 비우기', '순전파', '손실', '역전파', '갱신', '다음 학습']
function resetAll() {
  reset()
  begin()
}
function begin() {
  w.value = keys.map((k) => c[k])
  old.value = [0, 0, 0, 0]
  stage.value = -1
  round.value = 1
}
watch(c, begin, { immediate: true })
const row = computed(() => pass(w.value, old.value, c.rate))
const overflow = computed(() => row.value.next.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e30))
function move(i: number) {
  if (i !== 5) {
    if (i === 0 && c.clear) old.value = [0, 0, 0, 0]
    stage.value = i
    return
  }
  const { grad, next } = row.value
  old.value = grad
  w.value = next
  round.value++
  stage.value = -1
}
const fmt = (v: number) => (Math.abs(v) >= 1e6 ? format(v) : minus(+v.toFixed(6)))
const describeLoss = (loss: number) =>
  loss > 0 && loss < 1e-6 ? '0.000001보다 작습니다' : format(loss) + '입니다'
const hits = (p: number[]) => p.filter((v, i) => +(v >= 0.5) === [0, 1, 1, 0][i]).length
const metrics = (r: ReturnType<typeof fitXor>) => [r.loss.at(-1)!, hits(r.p)]
const source = computed(() =>
  c.mode
    ? py.replace('0.05, True, 1000', [c.lr, c.clear ? 'True' : 'False', c.steps].join(', '))
    : `import torch

params = torch.tensor([${keys.map((k) => c[k]).join(', ')}], dtype=torch.float64, requires_grad=True)
for i in range(${round.value}):
    if ${c.clear ? 'True' : 'False'}:
        params.grad = None
    w1, b1, w2, b2 = params
    z1 = 2*w1 + b1
    h = torch.relu(z1)
    prediction = w2*h + b2
    loss = (prediction - 1)**2
    loss.backward()
    print(i+1, z1.item(), h.item(), prediction.item(), loss.item(), params.grad.tolist())
    with torch.no_grad():
        params -= ${c.rate} * params.grad
        print(params.tolist())`,
)
</script>
<template>
  <Training
    ref="training"
    :link
    :source
    :worker
    :metrics
    :enabled="!!c.mode"
    :config="c"
    :fields="{ lr: '학습률', clear: clearLabel, steps: '갱신 횟수' }"
    :labels="['마지막 손실', '맞힌 개수']"
    :title="
      '07 XOR · 학습률 ' +
      c.lr +
      ' · ' +
      ('이전 기울기 ' + (c.clear ? '비움' : '비우지 않음')) +
      ' · ' +
      c.steps +
      '번'
    "
    :flow="['예측과 손실', '역전파로 기울기 계산', '가중치 갱신']"
    @reset="resetAll"
    @history="$emit('history')"
  >
    <template #intro
      ><p>
        입력에서 예측까지 계산하는 과정이 순전파입니다. 역전파는 손실부터 거꾸로 따라가며 각 계산의
        기울기를 곱합니다. 가중치는 그다음 갱신할 때 바뀝니다.
      </p>
      <p>
        먼저 숫자 하나가 두 층을 통과하는 과정을 따라가세요. 이어서 XOR의 네 입력을 모두 맞히도록 학습해
        봅니다.
      </p></template
    >
    <template #controls
      ><label
        >문제<select v-model.number="c.mode">
          <option value="0">한 단계씩 보기</option>
          <option value="1">XOR 학습하기</option>
        </select></label
      >
      <template v-if="!c.mode"
        ><Slide v-for="k in keys" :label="labels[k]" v-model="c[k]" :min="-2" :max="2" /><Slide
          label="학습률"
          v-model="c.rate"
          :min="0.01"
          :max="1"
          :step="0.01"
      /></template>
      <template v-else
        ><label
          >학습률<select v-model.number="c.lr">
            <option v-for="v in rates">{{ v }}</option>
          </select></label
        ><Slide label="갱신 횟수" v-model="c.steps" :min="100" :max="1000" :step="1"
      /></template>
      <label
        ><input type="checkbox" v-model="c.clear" :true-value="1" :false-value="0" />이전 기울기
        비우기</label
      ></template
    >
    <template #instant
      ><h3>학습 {{ round }}회차 · 입력 2, 정답 1</h3>
      <div class="controls-row">
        <button
          v-for="(name, i) in names"
          :disabled="stage + 1 !== i || (i === 5 && overflow)"
          @click="move(i)"
        >
          {{ !i && !c.clear ? '비우기 건너뛰기' : name }}
        </button>
      </div>
      <figure class="flow">
        <b>입력 2</b>→<b>ReLU {{ stage >= 1 ? fmt(row.h) : '?' }}</b
        >→<b>예측 {{ stage >= 1 ? fmt(row.p) : '?' }}</b
        >→<b>손실 {{ stage >= 2 ? fmt(row.loss) : '?' }}</b>
      </figure>
      <p v-if="stage < 0" class="notice">첫 단추부터 차례로 눌러 보세요.</p>
      <p v-else-if="stage === 0" class="notice">
        {{
          c.clear
            ? '이전 기울기를 비웠습니다.'
            : round === 1
              ? '첫 학습이라 아직 더할 기울기가 없습니다.'
              : '이전 기울기를 남겨 두었습니다.'
        }}
      </p>
      <p v-if="stage >= 1">
        z₁ = 2 × {{ factor(fmt(w[0])) }} + {{ factor(fmt(w[1])) }} = {{ fmt(row.z) }} · 예측 =
        {{ fmt(row.h) }} × {{ factor(fmt(w[2])) }} + {{ factor(fmt(w[3])) }} ≈ {{ fmt(row.p) }}
      </p>
      <p v-if="stage >= 2">손실 = ({{ fmt(row.p) }} − 1)² ≈ {{ fmt(row.loss) }}</p>
      <p v-if="stage >= 3" class="notice">
        예측에 대한 기울기 2 × (예측 − 1)은 {{ fmt(row.d) }}입니다. w₂의 기울기를 구할 때는 이 값에
        은닉층 출력을 곱하고, w₁의 기울기를 구할 때는 이 값에 w₂와 ReLU의 기울기와 입력 2를 곱합니다.
        {{ row.z <= 0 ? 'z₁이 0 이하라 이번 w₁과 b₁의 기울기는 0입니다.' : '' }}
        {{
          stage === 3
            ? '역전파를 마쳤습니다. 가중치는 아직 그대로입니다.'
            : '각 값에서 학습률 × 기울기를 뺐습니다.'
        }}
      </p>
      <p v-if="stage === 4 && overflow">값이 너무 커져 다음 학습을 멈췄습니다. 학습률을 낮춰 보세요.</p>
      <table>
        <thead>
          <tr>
            <th>이름</th>
            <th>이번 갱신 전</th>
            <th>기울기</th>
            <th>지금 값</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(k, i) in keys">
            <th>{{ labels[k] }}</th>
            <td>{{ fmt(w[i]) }}</td>
            <td>
              {{
                stage >= 3
                  ? fmt(row.grad[i])
                  : round > 1 && (!c.clear || stage < 0)
                    ? fmt(old[i])
                    : '없음'
              }}
            </td>
            <td>{{ fmt(stage === 4 ? row.next[i] : w[i]) }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="!c.clear && stage >= 3">
        앞에서 구한 기울기가 계속 더해집니다. w₁의 경우 {{ fmt(old[0]) }} +
        {{ factor(fmt(row.local[0])) }} ≈ {{ fmt(row.grad[0]) }}입니다.
      </p></template
    >
    <template #default="{ r, cfg }"
      ><p>입력 2개 → 은닉 뉴런 4개(Tanh) → 출력 1개 · BCEWithLogitsLoss와 Adam을 씁니다.</p>
      <p class="notice">
        {{ cfg.steps }}번 갱신한 뒤 손실은 {{ describeLoss(r.loss.at(-1)!) }}. 네 입력 중
        {{ hits(r.p) }}개를 맞혔습니다.
        {{
          cfg.clear
            ? '매번 새로 구한 기울기만 썼습니다.'
            : '앞에서 구한 기울기가 계속 더해져, 지금 데이터로 구한 기울기와 다른 값으로 갱신합니다.'
        }}
      </p>
      <Chart log title="XOR 손실" :series="[r.loss]" :labels="['손실']" />
      <table style="max-width: 24rem; margin-bottom: 1.5rem">
        <thead>
          <tr>
            <th>갱신 횟수</th>
            <th>손실</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="i in [0, 200, 400, cfg.steps].filter(
              (v, i, a) => v <= cfg.steps && a.indexOf(v) === i,
            )"
          >
            <th>{{ i }}번</th>
            <td>{{ r.loss[i] < 1e-6 ? format(r.loss[i]) : fmt(r.loss[i]) }}</td>
          </tr>
        </tbody>
      </table>
      <table>
        <thead>
          <tr>
            <th>입력</th>
            <th>정답</th>
            <th>정답이 1일 확률</th>
            <th>예측</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(v, i) in r.p">
            <th>{{ Math.floor(i / 2) }}, {{ i % 2 }}</th>
            <td>{{ [0, 1, 1, 0][i] }}</td>
            <td>{{ v >= 0.99995 ? '1에 가까움' : format(v) }}</td>
            <td>{{ +(v >= 0.5) }}</td>
          </tr>
        </tbody>
      </table></template
    >
    <template #more
      ><h3>한 단계의 기울기 · 정답 t</h3>
      <table>
        <tbody>
          <tr
            v-for="pair in [
              ['MSE 한 건', '2 × (예측 − t)'],
              ['시그모이드', '출력 × (1 − 출력)'],
              ['ReLU', '양수는 1, 음수는 0, 0에서는 PyTorch가 0 사용'],
              ['시그모이드 + BCE', '확률 − t'],
              ['Softmax + 교차 엔트로피', '종류별 확률 − 정답 표시(0 또는 1)'],
            ]"
          >
            <th>{{ pair[0] }}</th>
            <td>{{ pair[1] }}</td>
          </tr>
        </tbody>
      </table>
      <p>
        기울기 0은 계산 결과가 0이라는 뜻이고 None은 저장된 기울기가 없다는 뜻입니다. 노트북에서 같은
        계산으로 backward()를 두 번 호출하면 기울기 벡터의 길이가 0.027565에서 0.055129로 두 배가 됩니다.
      </p></template
    >
  </Training>
</template>
