<script setup lang="ts">
import { minus, factor } from './settings'
import { computed } from 'vue'
import Lesson from './Lesson.vue'
import Slide from './Slide.vue'
import Chart from './Chart.vue'
import { options, range } from './options'
import { review, shapes } from './steps'
const axes = { n: [1, 4, 32], c: [1, 3], h: [6, 8, 28, 32], w: [6, 8, 28, 32], k: [2, 8, 32] },
  labels = { n: '이미지 수 N', c: '채널 C', h: '높이 H', w: '너비 W', k: '필터 수' }
const { c, link, reset } = options(
  { mode: 0, x: 2, t: 10, weight: 3, lr: 0.1, n: 1, c: 1, h: 6, w: 6, k: 2 },
  {
    mode: [0, 1],
    x: range(-5, 5, 0.1),
    t: range(-20, 20),
    weight: range(-5, 5, 0.1),
    lr: range(0.01, 1, 0.01),
    ...axes,
  },
)
const r = computed(() => review(c.x, c.t, c.weight, c.lr)),
  image = computed(() => shapes(c.n, c.c, c.h, c.w, c.k))
const lo = computed(() => Math.floor(Math.min(c.weight, r.value.next)) - 2),
  step = computed(() => (Math.ceil(Math.max(c.weight, r.value.next)) + 2 - lo.value) / 200)
const rounded = (v: number) => +v.toFixed(8)
const fmt = (v: number) => minus(rounded(v))
const source = computed(() =>
  c.mode
    ? `import torch
from torch import nn

x = torch.zeros(${c.n}, ${c.c}, ${c.h}, ${c.w})
conv = nn.Conv2d(${c.c}, ${c.k}, 3, padding=1)
print(x.shape, conv.weight[0].numel())
for layer in [conv, nn.ReLU(), nn.MaxPool2d(2)]:
    x = layer(x)
    print(x.shape)`
    : `import torch

x, target = ${c.x}, ${c.t}
w = torch.tensor(${c.weight}, dtype=torch.float64, requires_grad=True)
w.grad = None
prediction = w*x
loss = (prediction-target)**2
loss.backward()
print(prediction.item(), loss.item(), w.grad.item())
with torch.no_grad():
    w -= ${c.lr} * w.grad
    print(w.item(), (w*x).item(), ((w*x-target)**2).item())`,
)
</script>
<template>
  <Lesson
    :source
    :link
    :flow="c.mode ? ['이미지', '특징 찾기', '크기 줄이기'] : ['순전파', '손실', '역전파', '갱신']"
    @reset="reset"
  >
    <template #intro
      ><p>가중치 하나를 고치고 손실이 어떻게 달라지는지 확인합니다.</p>
      <p>
        두 번째 문제에서는 합성곱 신경망(CNN)이 이미지를 처리할 때 각 축의 길이가 어떻게 바뀌는지
        살펴봅니다.
      </p></template
    >
    <template #controls
      ><label
        >문제<select v-model.number="c.mode">
          <option value="0">학습 한 번의 다섯 단계</option>
          <option value="1">이미지의 축과 CNN 미리 보기</option>
        </select></label
      >
      <template v-if="!c.mode"
        ><Slide label="입력" v-model="c.x" :min="-5" :max="5" /><Slide
          label="정답"
          v-model="c.t"
          :min="-20"
          :max="20"
          :step="1" /><Slide label="가중치" v-model="c.weight" :min="-5" :max="5" /><Slide
          label="학습률"
          v-model="c.lr"
          :min="0.01"
          :max="1"
          :step="0.01"
      /></template>
      <template v-else
        ><label v-for="(list, k) in axes"
          >{{ labels[k]
          }}<select v-model.number="c[k]">
            <option v-for="v in list">{{ v }}</option>
          </select></label
        ></template
      ></template
    >
    <template v-if="!c.mode"
      ><ol>
        <li>이전 기울기를 비웁니다.</li>
        <li>순전파 · {{ minus(c.x) }} × {{ factor(c.weight) }} = {{ fmt(r.p) }}</li>
        <li>손실 · ({{ fmt(r.p) }} − {{ factor(c.t) }})² = {{ fmt(r.loss) }}</li>
        <li>
          역전파 · 2 × ({{ fmt(r.p) }} − {{ factor(c.t) }}) × {{ factor(c.x) }} = {{ fmt(r.grad) }}
        </li>
        <li>
          갱신 · {{ minus(c.weight) }} − {{ c.lr }} × {{ factor(fmt(r.grad)) }} = {{ fmt(r.next) }}
        </li>
      </ol>
      <p class="notice">
        새 예측은 {{ fmt(r.after) }}입니다.
        {{
          !c.x ? '입력이 0이라 기울기도 0입니다.' : !r.grad ? '이미 정답을 맞혀 기울기가 0입니다.' : ''
        }}
        손실 변화 · {{ fmt(r.loss) }} → {{ fmt(r.end)
        }}{{
          rounded(r.end) === rounded(r.loss)
            ? ' (같음)'
            : rounded(r.end) > rounded(r.loss)
              ? ' (증가)'
              : ' (감소)'
        }}
      </p>
      <Chart
        title="가중치에 따른 손실 · ■ 갱신 전, ○ 갱신 후"
        axis="가중치"
        :start="lo"
        :step
        :labels="['제곱 오차']"
        :series="[range(0, 200).map((i) => ((lo + i * step) * c.x - c.t) ** 2)]"
        :before="(c.weight - lo) / step"
        :before-value="r.loss"
        :mark="(r.next - lo) / step"
        :mark-value="r.end"
    /></template>
    <template v-else
      ><p>
        N은 이미지 수, C는 색이나 특징을 담은 채널 수, H는 높이, W는 너비입니다. 필터 하나가 특징 지도 한
        장을 만듭니다.
      </p>
      <table>
        <thead>
          <tr>
            <th>단계</th>
            <th>(N, C, H, W)</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(shape, i) in [[c.n, c.c, c.h, c.w], image.conv, image.conv, image.pool]">
            <th>{{ ['입력', '합성곱', 'ReLU', '최대 풀링'][i] }}</th>
            <td>({{ shape.join(', ') }})</td>
          </tr>
        </tbody>
      </table>
      <p class="notice">
        필터 하나의 가중치는 편향을 빼고 3 × 3 × {{ c.c }} = {{ image.size }}개입니다. 필터 {{ c.k }}개로
        출력 채널 {{ c.k }}개를 만듭니다. 최대 풀링 뒤 높이와 너비는 {{ c.h / 2 }} × {{ c.w / 2 }}입니다.
      </p>
      <p>
        3 × 3 합성곱은 가장자리에 한 칸씩 0을 채우고 한 칸씩 이동합니다. ReLU는 음수를 0으로 바꿉니다.
        최대 풀링은 2 × 2 영역에서 가장 큰 값을 뽑고 두 칸씩 이동합니다. 합성곱을 어떻게 계산하는지는
        <a href="#/deep-learning/convolution">12에서 배웁니다.</a>
      </p></template
    >
    <template #more
      ><p>
        순전파에서 만든 점수는 확률로 바꾸기 전에 CrossEntropyLoss나 BCEWithLogitsLoss에 넣습니다. 활성화
        함수는 모델 안의 값을 바꾸고 손실함수는 예측과 정답을 비교합니다.
      </p>
      <p>
        backward()로 기울기를 구하고 step()으로 가중치와 편향을 고칩니다. Linear와 Conv2d에는 학습할 값이
        있고 ReLU와 최대 풀링에는 없습니다. CNN은 합성곱으로 특징을 찾고 ReLU로 비선형성을 더합니다.
      </p></template
    >
  </Lesson>
</template>
