<script setup lang="ts">
import { ref, onMounted, onUpdated, nextTick } from 'vue'
defineProps<{ title: string }>()
const modal = ref<HTMLDialogElement>()
const open = ref(false)
const container = ref<HTMLElement>()
function center(el?: HTMLElement) {
  const tree = el?.querySelector<SVGSVGElement>('.tree')
  if (!el || !tree) return
  const w = tree.getBoundingClientRect().width
  const x = Number(tree.dataset.root) / tree.viewBox.baseVal.width
  if (tree.dataset.centered === String(w)) return
  tree.dataset.centered = String(w)
  el.scrollLeft = w * x - el.clientWidth / 2
}
onMounted(() => center(container.value))
onUpdated(() => center(container.value))
function zoom() {
  open.value = true
  modal.value?.showModal()
  nextTick(() => center(modal.value?.querySelector<HTMLElement>('.art') ?? undefined))
}
</script>
<template>
  <figure>
    <div ref="container" tabindex="0" :aria-label="title" class="scroll art"><slot /></div>
    <figcaption>
      <span>{{ title }}</span
      ><button class="link" @click="zoom" :aria-label="title + ' 크게 보기'">크게 보기 ↗</button>
    </figcaption>
    <teleport to="body"
      ><dialog ref="modal" :aria-label="title" class="zoom" @close="open = false">
        <header>
          <h2>{{ title }}</h2>
          <button @click="modal?.close()">닫기</button>
        </header>
        <div v-if="open" class="scroll art" tabindex="0"><slot /></div></dialog
    ></teleport>
  </figure>
</template>
