<script setup lang="ts">
import { ref, watch } from 'vue'
const p = defineProps<{ source: string }>()
const info = ref('')
watch(
  () => p.source,
  () => (info.value = ''),
)
async function copy() {
  try {
    await navigator.clipboard.writeText(p.source)
    info.value = '복사했습니다.'
  } catch {
    info.value = '아래 코드를 선택해 복사해 주세요.'
  }
}
</script>
<template>
  <button @click="copy">코드 복사</button> <small role="status">{{ info }}</small>
  <pre><code>{{source}}</code></pre>
</template>
