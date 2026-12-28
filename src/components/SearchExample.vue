<script setup lang="ts">
import Figure from './Figure.vue'
defineProps<{ total: number }>()
</script>
<template>
  <Figure title="두 방법을 비교하는 16칸 예시">
    <img src="/images/search.png" alt="16개 조합을 모두 확인하는 방법과 일부만 무작위로 뽑는 방법" />
  </Figure>
  <p class="note">그림은 16개 조합을 가정한 예입니다. 지금 고른 조합은 {{ total }}개입니다.</p>
</template>
