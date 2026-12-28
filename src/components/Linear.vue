<script setup lang="ts">
import { computed } from 'vue'
import { feature } from '../domain/data'
import { coefficient, type Config, type Learned } from '../domain/model'
import Glossary from './Glossary.vue'
const props = defineProps<{ t: Learned; c: Config; cv: boolean }>()
const groups = computed(() => {
  const rows = props.t.features.map((key, i) => ({ key, value: props.t.importance[i] }))
  if (props.c.model === 'poly') rows.sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
  return rows.length > 10 ? [rows.slice(0, 10), rows.slice(10)] : [rows]
})
</script>
<template>
  <p v-if="t.curve && t.features.length > 1">
    상수항을 제외한 {{ t.features.length }}개 열을 학습 데이터 기준으로 표준화했습니다.
    <template v-if="groups.length > 1"> 계수는 절댓값이 큰 10개부터 보여 줍니다.</template>
  </p>
  <h3>각 열에 얼마를 곱할까요?</h3>
  <p>
    열마다 입력값에 <Glossary term="계수" />를 곱해 더하고 마지막에 <Glossary term="절편" />을 더합니다.
    열의 단위가 다르면 계수 크기를 그대로 견줄 수 없습니다.
  </p>
  <p class="note">{{ cv ? '테스트를 뺀 80% 전체로 다시 학습했습니다. ' : '' }}학습 {{ t.rows }}행</p>
  <component v-for="(rows, j) in groups" :key="j" :is="j ? 'details' : 'div'">
    <summary v-if="j">나머지 계수 {{ rows.length }}개</summary>
    <div class="scroll" tabindex="0">
      <table>
        <thead>
          <tr>
            <th>열</th>
            <th>계수</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="{ key, value } in rows" :key="key">
            <th>
              {{ feature(c.dataset, key) }}<small>{{ key }}</small>
            </th>
            <td>{{ coefficient(value) }}</td>
          </tr>
          <tr v-if="!j">
            <th>절편</th>
            <td>{{ coefficient(t.intercept!) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </component>
</template>
