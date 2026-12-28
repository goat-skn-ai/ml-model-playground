<script setup lang="ts">
import { methods } from './math'
import Lab from './Lab.vue'
import { ref } from 'vue'
defineProps<{ hash: string }>()
const lab = ref<InstanceType<typeof Lab>>()
defineExpose({
  canCompare: (r: Parameters<InstanceType<typeof Lab>['choose']>[0]) => lab.value?.canCompare(r),
  choose: (r: Parameters<InstanceType<typeof Lab>['choose']>[0]) => lab.value?.choose(r),
})
defineEmits(['history'])
import Opt from './Opt.vue'
import Together from './Together.vue'
</script>
<template>
  <Lab ref="lab" :hash="hash" :reg="false" @history="$emit('history')">
    <template #intro="{ c, busy, reset }">
      <section>
        <h2>알아보기</h2>
        <div class="split">
          <div>
            <p>
              손실은 예측이 정답에서 얼마나 벗어났는지 나타냅니다. 최적화 함수는 손실을 줄이기 위해 어떤
              방향으로 얼마나 움직일지 정합니다.
            </p>
            <p>
              기본 경사 하강법(SGD)은 기울기의 반대 방향으로 움직입니다. 학습률이 크면 한 번에 멀리
              가지만 최소점을 지나칠 수도 있습니다.
            </p>
          </div>
          <figure>
            <img
              :src="'./images/deep/' + 'steps' + '.svg'"
              :alt="'학습률별로 같은 출발점에서 이동한 위치'"
            />
          </figure>
        </div>
      </section>
      <section>
        <h2>문제 고르기</h2>
        <div class="controls-row">
          <button
            v-for="(label, key) in {
              scalar: '식 하나의 최소점 찾기',
              linear: '점 200개로 회귀 학습하기',
            }"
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
    </template>
    <template #controls="{ c, normalized }"
      ><label
        >방법<select id="method" v-model="c.method">
          <option v-for="m in methods" :key="m">{{ m }}</option>
        </select></label
      >
      <label
        >갱신 횟수 (1~100)<input
          id="steps"
          @change="Object.assign(c, normalized)"
          type="number"
          min="1"
          max="100"
          v-model.number="c.steps"
      /></label>
      <label
        >학습률 (0.01~1.20)<input
          id="lr"
          @change="Object.assign(c, normalized)"
          type="number"
          min=".01"
          max="1.2"
          step=".01"
          v-model.number="c.lr"
      /></label>
      <label
        >학습률 조절<input type="range" min=".01" max="1.2" step=".01" v-model.number="c.lr" /></label
    ></template>
    <template #result="{ training, trace, labels, reading }">
      <Opt v-if="trace" :trace="trace"
    /></template>
    <template #more="{ trace, groups }"
      ><Together v-if="trace" :trace="trace" :groups="groups" /></template
  ></Lab>
</template>
