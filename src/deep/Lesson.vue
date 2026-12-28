<script setup lang="ts">
import Layout from './Layout.vue'
import Copy from './Copy.vue'
defineProps<{ source: string; link: string; flow: string[]; numpy?: boolean; busy?: boolean }>()
defineEmits(['reset'])
</script>
<template>
  <section>
    <h2>알아보기</h2>
    <div class="split">
      <div><slot name="intro" /></div>
      <figure class="flow">
        <template v-for="(word, i) in flow" :key="i"
          ><span v-if="i">→</span><b>{{ word }}</b></template
        >
      </figure>
    </div>
  </section>
  <Layout
    ><template #controls>
      <fieldset class="inputs" :disabled="busy"><slot name="controls" /></fieldset>
      <slot name="train" />
      <div class="controls-row">
        <button :disabled="busy" @click="$emit('reset')">처음 설정으로</button
        ><a :href="link">현재 설정 링크</a>
      </div>
    </template>
    <section id="deep-result">
      <h2>결과</h2>
      <slot />
    </section>
    <slot name="prior" />
  </Layout>
  <details>
    <summary>더 알아보기</summary>
    <slot name="more" />
  </details>
  <details>
    <summary>{{ numpy ? 'NumPy' : 'PyTorch' }} 코드 보기</summary>
    <Copy :source="source" />
  </details>
</template>
