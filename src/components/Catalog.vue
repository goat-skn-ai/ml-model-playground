<script setup lang="ts">
import { exampleNamed } from '../boosting/registry'
import { ref } from 'vue'
import { groups, link } from '../domain/catalog'
const filter = ref('전체')
</script>
<template>
  <main class="catalog">
    <div class="book-heading">
      <h1>모델 고르기</h1>
      <div class="options" role="group" aria-label="예측할 대상">
        <button
          v-for="f in ['전체', '분류', '회귀']"
          :key="f"
          :aria-pressed="filter === f"
          @click="filter = f"
        >
          {{ f === '분류' ? '종류를 맞히는 분류' : f === '회귀' ? '숫자를 예측하는 회귀' : f }}
        </button>
      </div>
    </div>
    <div class="columns">
      <div v-for="(part, j) in [groups.slice(0, 3), groups.slice(3)]" :key="j">
        <template v-for="(group, i) in part" :key="group.name">
          <section
            v-if="group.items.some((e) => filter === '전체' || e[1].includes(filter))"
            class="index-section"
          >
            <h2>
              <span>0{{ i + 1 + 3 * j }}</span
              >{{ group.name }}
            </h2>
            <template v-for="[title, kind, description] in group.items" :key="title">
              <a v-if="filter === '전체' || kind.includes(filter)" :href="link(title)" class="entry">
                <div>
                  <b>{{ title }}</b> <small v-if="!title.endsWith(kind)">{{ kind }}</small>
                  <p>{{ description }}</p>
                </div>
                <span>{{ exampleNamed(title) ? '예시' : '열기' }} →</span>
              </a>
            </template>
          </section>
        </template>
      </div>
    </div>
  </main>
</template>
