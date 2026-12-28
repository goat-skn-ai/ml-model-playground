<script setup lang="ts">
import { ref, computed } from 'vue'
import { units, type Unit } from './settings'
import Lab from './Lab.vue'
import Cifar from './Cifar.vue'
import { format } from './settings'
import { terms } from './terms'
import './deep.css'
const props = defineProps<{ hash: string }>()
const slug = props.hash.split('?')[0].split('/').slice(2).join('/') as Unit
const unit = Object.hasOwn(units, slug) ? slug : null
const dialog = ref<HTMLDialogElement>(),
  history = ref(false)
const lab = ref<InstanceType<typeof Lab>>()
function compare(run: Parameters<NonNullable<typeof lab.value>['choose']>[0]) {
  dialog.value?.close()
  lab.value?.choose(run)
}
function open(log: boolean) {
  history.value = log
  dialog.value?.showModal()
}
const runs = computed(() => {
  if (!history.value) return []
  try {
    return JSON.parse(localStorage.getItem('ml1:deep-runs') || '[]')
  } catch {
    return []
  }
})
</script>
<template>
  <Teleport to="#deep-tools"
    ><button @click="open(false)">용어 풀이</button
    ><button @click="open(true)">실행 기록</button></Teleport
  >
  <main class="deep">
    <template v-if="unit">
      <a href="#/deep-learning">← 단원 고르기</a>
      <h1>{{ units[unit] }}</h1>
      <Cifar v-if="unit === 'cifar10'" />
      <Lab v-else ref="lab" :reg="unit === 'regularization'" :hash="hash" @history="open(true)" />
    </template>
    <template v-else>
      <p class="warning" v-if="slug">이 주소에는 단원이 없습니다. 아래에서 골라 주세요.</p>
      <h1>단원 고르기</h1>
      <p class="lead">학습이 진행되면서 손실이 어떻게 달라지는지 살펴봅니다.</p>
      <a class="chapter" v-for="(title, id) in units" :key="id" :href="'#/deep-learning/' + id">
        <span>{{ title.slice(0, 2) }}</span>
        <div>
          <b>{{ title.slice(3) }}</b>
          <p>
            {{
              {
                optimizer: '학습률과 갱신 방법을 바꿔 최소점으로 가는 길을 비교합니다.',
                regularization: '반달 모양 점을 나누며 학습과 검증 결과를 비교합니다.',
                cifar10: '작은 컬러 이미지를 분류하는 과정과 저장된 결과를 봅니다.',
              }[id]
            }}
          </p>
        </div>
        <span>열기 →</span></a
      >
    </template>
    <dialog ref="dialog" @close="history = false">
      <header>
        <h2>{{ history ? '실행 기록' : '용어 풀이' }}</h2>
        <button @click="dialog?.close()">닫기</button>
      </header>
      <template v-if="history"
        ><p v-if="!runs.length">아직 학습한 기록이 없습니다.</p>
        <article v-for="run in runs" :key="run.id">
          <a :href="run.url" @click="dialog?.close()">{{ run.title }}</a>
          <p>
            {{
              run.reg
                ? '검증 손실 ' + format(run.values[2]) + ' · 검증 정확도 ' + format(run.values[3])
                : '마지막 손실 ' + format(run.loss.at(-1))
            }}
          </p>
          <button v-if="lab?.canCompare(run)" @click="compare(run)">비교</button>
        </article></template
      >
      <dl v-else>
        <template v-for="(v, k) in terms" :key="k"
          ><dt>{{ k }}</dt>
          <dd>{{ v }}</dd></template
        >
      </dl>
    </dialog>
  </main>
</template>
