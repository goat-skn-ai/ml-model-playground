<script setup lang="ts">
import { minus } from './settings'
import { computed } from 'vue'
import { activate, softmax } from './functions'
import { options, range } from './options'
import Lesson from './Lesson.vue'
import Chart from './Chart.vue'
import Slide from './Slide.vue'
const names = ['계단', '시그모이드', 'Tanh', 'ReLU', 'Leaky ReLU'],
  alpha = [0.01, 0.05, 0.1, 0.2, 0.3],
  xs = range(-5, 5, 0.1)
const { c, link, reset } = options(
  { fn: 1, x: 1, depth: 5, alpha: 0.01, a: 2, b: 1, d: 0.1 },
  { fn: range(0, 4), x: xs, depth: range(1, 10), alpha, a: xs, b: xs, d: xs },
)
const scores = computed(() => [c.a, c.b, c.d])
const curve = computed(() => xs.map((x) => activate(c.fn, x, c.alpha, 1)[0]))
const rows = computed(() => activate(c.fn, c.x, c.alpha, c.depth))
const unknown = computed(() => !c.fn && !c.x)
const show = (v: number) =>
  minus(v === 0 ? '0' : Math.abs(v) < 1e-9 ? v.toExponential(4) : v.toFixed(10).replace(/\.?0+$/, ''))
const residual = [
  [0.0013679, 41.09739304],
  [0.00060272, 36.76657486],
  [0.00083211, 26.17325401],
  [0.00147048, 20.78760719],
  [0.00593741, 25.910326],
  [0.02411273, 1.65511084],
  [0.05837698, 19.96334076],
  [0.06142307, 22.51926613],
  [0.17638037, 19.16472244],
  [0.33042926, 21.37404823],
]
const source = computed(
  () => `import torch
import torch.nn.functional as F
input_value = torch.tensor(${c.x.toFixed(1)}, dtype=torch.float64, requires_grad=True)
output = input_value
for depth in range(1, ${c.depth + 1}):
    output = ${['(output > 0).double()', 'torch.sigmoid(output)', 'torch.tanh(output)', 'F.relu(output)', 'F.leaky_relu(output, negative_slope=' + c.alpha + ')'][c.fn]}
    gradient = ${c.fn ? 'torch.autograd.grad(output, input_value, retain_graph=True)[0].item()' : unknown.value ? '"정해지지 않음"' : '0'}
    print(depth, output.item(), gradient)
logits = torch.tensor(${JSON.stringify(scores.value)}, dtype=torch.float64)
p = F.softmax(logits, dim=0)
print(p.tolist(), p.sum().item())`,
)
</script>
<template>
  <Lesson
    :link="link"
    :source="source"
    :flow="['입력 x', '함수 f', '다시 f', '마지막 출력']"
    @reset="reset"
  >
    <template #intro
      ><p>
        활성화 함수는 뉴런의 계산 결과를 곡선이나 꺾인 모양으로 바꿉니다. 이 비선형성 덕분에 여러 층으로
        복잡한 모양을 나타낼 수 있습니다.
      </p>
      <p>
        입력을 조금 바꿀 때 출력이 얼마나 변하는지 기울기로 봅니다. 여기서는 가중치 없이 같은 함수만
        반복합니다.
      </p></template
    >
    <template #controls
      ><label
        >함수<select v-model.number="c.fn">
          <option v-for="(name, i) in names" :value="i">{{ name }}</option>
        </select></label
      ><Slide label="입력 x" :min="-5" :max="5" v-model="c.x" /><Slide
        label="층의 깊이"
        :min="1"
        :max="10"
        :step="1"
        v-model="c.depth"
      /><label v-if="c.fn === 4"
        >음수 쪽 기울기 α<select v-model.number="c.alpha">
          <option v-for="v in alpha">{{ v }}</option>
        </select></label
      ></template
    >
    <p class="notice">
      입력 {{ minus(c.x) }}에 {{ names[c.fn] }} 함수를 {{ c.depth }}번 적용하면 출력은
      {{ show(rows.at(-1)!.y) }}입니다.
      {{ unknown ? '' : '처음 입력에 대한 기울기는 ' + show(rows.at(-1)!.g) + '입니다.' }}
      {{
        [
          '계단 함수는 0에서 미분할 수 없고 다른 곳의 기울기는 0입니다. 미분은 06에서 배웁니다.',
          '시그모이드의 기울기는 최대 0.25이므로 반복할수록 작아집니다.',
          c.x === 0
            ? 'Tanh는 입력이 0이면 깊이에 관계없이 기울기가 1입니다.'
            : 'Tanh는 입력의 절댓값이 커질수록 평평해집니다.',
          'ReLU는 음수에서 기울기가 0입니다. 0에서도 PyTorch는 0을 씁니다.',
          'Leaky ReLU는 음수에서 기울기가 α입니다. 0에서도 PyTorch는 α를 씁니다.',
        ][c.fn]
      }}
    </p>
    <div class="pair">
      <Chart
        v-for="k in ['y', 'g'] as const"
        :title="k === 'y' ? '한 번 적용한 출력' : '한 번 적용한 기울기'"
        :series="[curve.map((r) => r[k])]"
        :start="-5"
        :step="0.1"
        :mark="xs.indexOf(c.x)"
        :gap="k === 'g' && !c.fn ? 50 : undefined"
        axis="입력 x"
        :labels="[
          unknown && k === 'g'
            ? '입력 0에서는 기울기가 정해지지 않습니다.'
            : '입력 ' + minus(c.x) + ' → ' + show(rows[0][k]),
        ]"
      />
    </div>
    <Chart
      v-if="rows[0].g"
      gradient
      log
      title="처음 입력에 대한 기울기"
      :start="1"
      axis="깊이"
      :series="[rows.map((r) => r.g)]"
      :labels="[]"
    />
    <figure v-else class="flow">
      <b
        >깊이 {{ c.depth === 1 ? '1' : '1~' + c.depth }} · 기울기
        {{ unknown ? '정해지지 않음' : '0' }}</b
      ><span>로그 눈금에 나타낼 수 없습니다.</span>
    </figure>
    <table>
      <thead>
        <tr>
          <th>깊이</th>
          <th>출력</th>
          <th>기울기</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(r, i) in rows">
          <td>{{ i + 1 }}</td>
          <td>{{ show(r.y) }}</td>
          <td>{{ unknown ? '정해지지 않음' : show(r.g) }}</td>
        </tr>
      </tbody>
    </table>
    <template #more
      ><h3>Softmax · 점수 세 개를 확률로</h3>
      <fieldset class="inputs">
        <Slide
          v-for="(k, i) in ['a', 'b', 'd'] as const"
          :label="'점수 ' + i"
          v-model="c[k]"
          :min="-5"
          :max="5"
        />
      </fieldset>
      <p>
        확률
        {{
          softmax(scores)
            .map((v) => v.toFixed(4))
            .join(' · ')
        }}
        · 반올림 전 합 1
      </p>
      <p>
        층을 거슬러 기울기를 구하는 역전파에서 기울기가 0에 가까워지면 기울기 소실, 지나치게 커지면
        기울기 폭발이라고 합니다.
      </p>
      <h3>잔차 연결 · 층의 결과에 입력을 더하기</h3>
      <p>
        수업 노트북에 저장된 실행 결과입니다. 입력 쪽부터 층마다 가중치의 기울기 크기를 쟀습니다. 두
        모델의 출력과 손실이 달라 기울기 크기만으로 어느 모델이 더 좋은지 정할 수 없습니다.
      </p>
      <table>
        <thead>
          <tr>
            <th>층</th>
            <th>일반 모델</th>
            <th>잔차 연결</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, i) in residual">
            <td>{{ i + 1 }}</td>
            <td v-for="v in r">{{ v.toFixed(8) }}</td>
          </tr>
        </tbody>
      </table></template
    >
  </Lesson>
</template>
