<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
const wrap = ref<HTMLElement>(),
  overflow = ref(false)
const observer = new ResizeObserver(() => {
  const el = wrap.value
  overflow.value = !!el && el.scrollWidth > el.clientWidth
})
onMounted(() => {
  observer.observe(wrap.value!)
  observer.observe(wrap.value!.querySelector('table')!)
})
onUnmounted(() => observer.disconnect())
defineProps<{ matrix: number[][]; names: string[] }>()
</script>
<template>
  <h3>혼동 행렬</h3>
  <p>행은 실제 종류, 열은 예측한 종류입니다. 대각선은 맞힌 장수입니다.</p>
  <p v-if="overflow">표를 옆으로 밀면 나머지 열이 보입니다.</p>
  <div ref="wrap" class="scroll-table" tabindex="0">
    <table class="matrix-grid metrics">
      <thead>
        <tr>
          <th>실제 ＼ 예측</th>
          <th v-for="(_, i) in names" :title="names[i]">{{ i }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, i) in matrix">
          <th>{{ i }} {{ names[i].split(' ')[0] }}</th>
          <td
            v-for="(n, j) in row"
            :class="{ 'data-highlight': i === j }"
            :title="names[i] + ' → ' + names[j]"
          >
            {{ n }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <div class="legend">
    <span v-for="(name, i) in names">{{ i }} {{ name }}</span>
  </div>
</template>
<style scoped>
.legend {
  margin-top: 0.85rem;
}
.scroll-table .matrix-grid {
  min-width: 510px;
}
.matrix-grid :is(td, th) {
  padding-inline: 0.38rem;
  text-align: center;
  white-space: nowrap;
}
.matrix-grid th:first-child {
  text-align: left;
  position: sticky;
  left: 0;
  background: var(--bg);
}
</style>
