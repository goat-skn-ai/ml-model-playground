<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
defineProps<{ hint: string }>()
const box = ref<HTMLElement>(),
  over = ref(false)
let observer: ResizeObserver
onMounted(() => {
  const el = box.value!
  observer = new ResizeObserver(() => {
    over.value = el.scrollWidth > el.clientWidth + 1
  })
  observer.observe(el)
  observer.observe(el.firstElementChild!)
})
onBeforeUnmount(() => observer.disconnect())
</script>
<template>
  <div class="note" v-show="over">{{ hint }}</div>
  <div class="scroll" ref="box" :tabindex="over ? 0 : undefined"><slot /></div>
</template>
