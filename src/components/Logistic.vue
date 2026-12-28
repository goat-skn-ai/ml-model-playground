<script setup lang="ts">
import { computed, ref } from 'vue'
import { cell, data, feature, positive } from '../domain/data'
import { coefficient, type Config, type Learned } from '../domain/model'
import Glossary from './Glossary.vue'
import Lines from './Lines.vue'
const p = defineProps<{ t: Learned; c: Config; cv: boolean }>()
const labels = computed(() => data[p.c.dataset].labels)
const selected = ref(0)
const series = computed(() => labels.value.map((_, j) => p.t.probabilities!.map((row) => row[j + 1])))
import { axisName } from '../domain/plots'
const keyName = computed(() => p.t.features[p.t.axis!])
const fixed = computed(() =>
  Object.entries(p.t.fixed!)
    .map(
      ([k, v]) =>
        axisName(p.c.dataset, k) +
        ' ' +
        cell(
          p.c.dataset,
          data[p.c.dataset].keys.indexOf(k),
          typeof v === 'number' ? Number(v.toPrecision(8)) : v,
        ),
    )
    .join(' · '),
)
const odds = (n: number) => (Math.exp(n) > 1e5 ? Math.exp(n).toExponential(3) : coefficient(Math.exp(n)))
</script>
<template>
  <h3>계수를 몇 번 조정했을까요?</h3>
  <p>
    최대 {{ c.max_iter }}회 중 실제 반복 횟수는 {{ t.iterations!.join(' · ') }}회입니다.
    {{ cv ? '앞에서부터 각 겹이며 마지막은 테스트를 제외한 80%로 다시 학습한 결과입니다.' : '' }}
  </p>
  <p v-if="!t.failed?.length">
    모든 학습에서 계수가 수렴했습니다. 계산을 멈출 만큼 변화가 작아졌다는 뜻입니다.
  </p>
  <h3>입력에 따라 확률이 어떻게 바뀔까요?</h3>
  <p>
    {{ axisName(c.dataset, keyName) }} 값만 바꿨습니다. 나머지 숫자는 빈칸을 뺀 학습 행의 중앙값으로
    고정했습니다.
    <template v-if="t.categories">성별과 탑승 항구는 가장 흔한 값으로 고정했습니다.</template>
    {{ cv ? '그림과 계수는 다시 학습한 모델 기준입니다.' : '' }}
  </p>
  <details v-if="Object.keys(t.fixed!).length > 4">
    <summary>고정한 값 보기</summary>
    <p>{{ fixed }}</p>
  </details>
  <p v-else>고정한 값 · {{ fixed }}</p>
  <Lines
    :series="series"
    :labels="labels"
    title="종류별 예측 확률 · 0에서 1 사이"
    probability
    :inputs="t.probabilities!.map((row) => row[0])"
    :discrete="t.discrete"
    :suffix="keyName === 'Pclass' ? '등급' : '명'"
    :name="axisName(c.dataset, keyName)"
  />
  <h3>입력값에 무엇을 곱할까요?</h3>
  <p v-if="t.categories">
    숫자 5열은 표준편차 한 단위, 성별·항구 열은 0에서 1로 바뀔 때의 계수입니다. 단위가 달라 크기를 그대로
    견줄 수 없습니다.
  </p>
  <p v-else>계수는 표준화한 입력값을 기준으로 읽습니다.</p>
  <div class="options" v-if="labels.length > 2">
    <button v-for="(name, i) in labels" :key="name" :aria-pressed="i === selected" @click="selected = i">
      {{ name }}
    </button>
  </div>
  <p v-else>
    {{ labels[positive(c.dataset)] }} 쪽을 기준으로 읽습니다. 다른 열이 같다면 양의 계수는 그쪽 확률을
    높이고 음의 계수는 낮춥니다.
  </p>
  <p v-if="labels.length > 2">각 품종의 점수를 따로 구하고 세 점수를 함께 사용해 확률로 바꿉니다.</p>
  <div class="scroll" tabindex="0">
    <table>
      <thead>
        <tr>
          <th>열</th>
          <th><Glossary term="계수" /></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(key, i) in t.features" :key="key">
          <th>
            {{ feature(c.dataset, key) }}<small>{{ key }}</small>
          </th>
          <td>{{ coefficient(t.weights![selected][i]) }}</td>
        </tr>
        <tr>
          <th>절편</th>
          <td>{{ coefficient(t.biases![selected]) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
  <details v-if="labels.length === 2">
    <summary>오즈비로 읽기</summary>
    <p>
      오즈는 찾으려는 쪽의 확률을 반대쪽 확률로 나눈 값입니다. 각 배수는 해당 열의 값이 1만큼 커질 때
      오즈에 곱하는 값입니다.
      <template v-if="t.categories"
        >숫자 열의 1은 표준편차 한 단위입니다. 성별이나 항구를 바꾸면 기존 범주의 배수로 나누고 새 범주의
        배수를 곱합니다.</template
      >
    </p>
    <p v-for="(key, i) in t.features" :key="key">
      {{ feature(c.dataset, key) }} · {{ odds(t.weights![0][i]) }}배
    </p>
  </details>
</template>
