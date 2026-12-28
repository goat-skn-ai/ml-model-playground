<script setup lang="ts">
import { ref } from 'vue'
import { glossary, type Term } from '../domain/copy'
const props = defineProps<{ term?: Term }>()
const modal = ref<HTMLDialogElement>()
</script>
<template>
  <button :class="term ? 'term' : 'link'" @click="modal?.showModal()">{{ term || '용어 풀이' }}</button>
  <teleport to="body"
    ><dialog ref="modal" :aria-label="term || '용어 풀이'" class="glossary">
      <header>
        <h2>{{ term || '용어 풀이' }}</h2>
        <button @click="modal?.close()">닫기</button>
      </header>
      <p v-if="props.term">{{ glossary[props.term] }}</p>
      <dl v-else>
        <template v-for="(description, title) in glossary" :key="title"
          ><dt>{{ title }}</dt>
          <dd>{{ description }}</dd></template
        >
      </dl>
    </dialog></teleport
  >
</template>
