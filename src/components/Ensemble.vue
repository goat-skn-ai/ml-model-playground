<script setup lang="ts">
import { computed } from 'vue'
import { feature, regression } from '../domain/data'
import { fmt, coefficient, type Config, type Learned } from '../domain/model'
import Lines from './Lines.vue'
const p = defineProps<{ t: Learned; c: Config; cv: boolean; final?: boolean }>()
const label = computed(() => (p.final || p.c.method === 'test' ? '테스트' : p.cv ? '검증 평균' : '검증'))
const order = computed(() =>
  p.t.features.map((key, i) => ({ key, value: p.t.importance[i] })).sort((a, b) => b.value - a.value),
)
</script>
<template>
  <h3 v-if="t.oob !== undefined">뽑히지 않은 행으로 채점하면 어떨까요?</h3>
  <template v-if="t.oob !== undefined">
    <p>
      각 트리가 학습할 행을 중복해서 뽑으면 일부 행은 빠집니다. 한 행을 학습에 쓰지 않은 트리들의 예측만
      모아 채점한 값이 OOB 점수입니다.
    </p>
    <p>
      <b>OOB {{ regression(c.dataset) ? 'R²' : '정확도' }} {{ fmt(t.oob) }}</b> · 학습 {{ t.rows }}행
    </p>
    <p class="note" v-if="c.threshold !== 0.5">
      OOB는 기본 분류 기준으로 계산하므로 바꾼 기준값이 반영되지 않습니다.
    </p>
  </template>
  <template v-if="t.stages">
    <h3>트리를 더할수록 점수가 어떻게 변할까요?</h3>
    <p>학습 점수는 계속 오르는데 다른 행에서 점수가 떨어지는 구간이 있는지 살펴봅니다.</p>
    <p v-if="cv">각 단계에서 겹마다 학습과 검증 점수를 따로 구한 뒤 평균을 냈습니다.</p>
    <p v-if="label === '테스트'" class="warning">
      테스트를 이미 확인했습니다. 이 곡선을 보고 설정을 고르면 테스트 점수는 참고로만 봅니다.
    </p>
    <Lines
      :series="t.stages"
      :labels="['학습', label]"
      :title="'트리 수에 따른 ' + (regression(c.dataset) ? 'R²' : '정확도')"
    />
  </template>
  <h3>어떤 열이 나누기에 많이 쓰였을까요?</h3>
  <p>
    각 열로 나눌 때 {{ regression(c.dataset) ? '제곱 오차' : '정답이 섞인 정도' }}가 줄어든 기여를 모은
    비중입니다. 원인과 결과를 뜻하지 않습니다.
  </p>
  <p class="note" v-if="cv">
    특성 중요도{{ t.oob !== undefined ? '와 OOB 점수는' : '는' }} 테스트를 제외한 80%로 다시 학습해
    구했습니다.
  </p>
  <component
    v-for="(rows, i) in order.length > 10 ? [order.slice(0, 10), order.slice(10)] : [order]"
    :key="i"
    :is="i ? 'details' : 'div'"
  >
    <summary v-if="i">나머지 특성 중요도 {{ rows.length }}개</summary>
    <div v-for="e in rows" :key="e.key" class="importance">
      <span
        >{{ feature(c.dataset, e.key) }}<small>{{ e.key }}</small></span
      ><meter :value="e.value" /><b>{{ coefficient(e.value) }}</b>
    </div>
  </component>
</template>
