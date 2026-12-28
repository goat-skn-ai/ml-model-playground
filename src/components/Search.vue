<script setup lang="ts">
import { computed, watch } from 'vue'
import { fields, param, plan, display, type Search, type Value } from '../domain/search'
import { regression } from '../domain/data'
import Glossary from './Glossary.vue'
import SearchExample from './SearchExample.vue'
const p = defineProps<{ s: Search; busy: boolean; showExample: boolean }>()
defineEmits(['back'])
const fs = computed(() => fields(p.s.base, p.s.folds))
const stats = computed(() => plan(p.s))
function toggle(key: string, v: Value, values: Value[]) {
  const chosen = p.s.choices[key]
  p.s.choices[key] = values.filter((x) => (x === v ? !chosen.includes(x) : chosen.includes(x)))
}
watch(
  () => p.s.folds,
  () => {
    for (const f of fs.value) {
      const keep = p.s.choices[f.key].filter((v) => f.values.includes(v))
      p.s.choices[f.key] = keep.length ? keep : [f.values.at(-1)!]
    }
  },
)
watch(
  () => stats.value.total,
  (n) => {
    if (!p.s.random) p.s.iterations = Math.min(8, n)
  },
)
</script>
<template>
  <div v-if="!fs.length">
    <p>
      {{
        s.base.model === 'voting'
          ? '정할 것이 합치는 방법과 넣을 모델뿐이라 모두 여덟 가지입니다. 하나씩 바꿔 앞뒤 점수를 비교해 보세요.'
          : s.base.model === 'linear'
            ? '학습 전에 사람이 정하는 하이퍼파라미터가 없어 찾을 조합이 없습니다. 쓸 열을 바꿔 가며 비교해 보세요.'
            : '정할 값이 차수 하나이고 후보도 많아야 다섯 개입니다. 차수를 직접 바꿔 앞뒤 점수를 비교해 보세요.'
      }}
    </p>
    <button @click="$emit('back')">직접 정하기</button>
  </div>
  <template v-else>
    <h3>방법 고르기</h3>
    <p>
      <Glossary term="하이퍼파라미터 튜닝" />으로 <Glossary term="조합" />마다 검증 점수를 비교합니다.
    </p>
    <div class="options methods">
      <button
        v-for="(name, i) in ['GridSearchCV', 'RandomizedSearchCV']"
        :key="name"
        :disabled="busy"
        :aria-pressed="s.random === !!i"
        @click="s.random = !!i"
      >
        {{ name }}<small>{{ i ? '정한 수만 무작위로 확인' : '모든 조합 확인' }}</small>
      </button>
    </div>
    <details class="mobile-example" v-if="showExample">
      <summary>두 방법 비교 그림 보기</summary>
      <SearchExample :total="stats.total" />
    </details>
    <h3>후보 고르기</h3>
    <p>
      <Glossary term="하이퍼파라미터" />마다 후보를 하나 이상 남겨 주세요.
      {{
        s.random
          ? 'param_distributions는 무작위로 뽑을 후보 목록입니다.'
          : 'param_grid는 모두 확인할 후보 목록입니다.'
      }}
    </p>
    <template v-for="f in fs" :key="f.key">
      <div
        class="setting"
        v-if="f.key !== 'gamma' || s.choices.kernel.includes('rbf')"
        :data-setting="f.name"
      >
        <b>{{ f.name }}</b> <small>{{ param(f.key, s.base) }}</small>
        <p v-if="f.key === 'gamma'" class="note">rbf에만 적용합니다.</p>
        <p v-if="f.key === 'C'" class="note">C를 줄일수록 규제가 강해집니다.</p>
        <div class="options" role="group" :aria-label="f.name">
          <button
            v-for="v in f.values"
            :key="String(v)"
            :aria-pressed="s.choices[f.key].includes(v)"
            :disabled="busy || (s.choices[f.key].length === 1 && s.choices[f.key][0] === v)"
            @click="toggle(f.key, v, f.values)"
          >
            {{ display(v, f.key) }}
          </button>
        </div>
      </div></template
    >
    <p v-if="s.base.model === 'logistic'">최대 반복 횟수는 {{ s.base.max_iter }}회로 유지합니다.</p>
    <p v-if="s.choices.k">표준화 설정을 유지합니다({{ s.base.scale ? '켬' : '끔' }}).</p>
    <p>
      테스트 20%를 떼어 두고 <Glossary term="Pipeline" />으로 학습합니다. 전처리가 있으면 매번 해당 겹의
      학습 행에서만 기준을 구합니다.
    </p>
    <div class="setting" data-setting="겹 수">
      <label
        >겹 수(cv) · {{ regression(s.base.dataset) ? 'K-Fold · R²' : '층화 K-Fold · 정확도' }}
        <select :disabled="busy" v-model.number="s.folds">
          <option v-for="i in 8" :value="i + 2" :key="i">{{ i + 2 }}겹</option>
        </select></label
      >
      <label v-if="s.random"
        >뽑을 조합 수(n_iter)
        <input
          type="number"
          min="1"
          :max="stats.maxIterations"
          :disabled="busy"
          v-model.number="s.iterations"
      /></label>
    </div>
  </template>
</template>
<style scoped>
.methods small {
  color: inherit;
}
</style>
