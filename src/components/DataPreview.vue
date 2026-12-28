<script setup lang="ts">
import { computed } from 'vue'
import { cell, data, positive, files, type Dataset } from '../domain/data'
defineProps<{ datasets: Dataset[]; view: string }>()
import Figure from './Figure.vue'
import Glossary from './Glossary.vue'
const d = defineModel<Dataset>({ required: true })
const ds = computed(() => data[d.value])
</script>
<template>
  <section id="data">
    <div class="line">
      <h2><span class="num">02</span>데이터 고르기</h2>
      <div class="options" role="group" aria-label="데이터">
        <button v-for="id in datasets" :key="id" @click="d = id" :aria-pressed="d === id">
          {{ data[id].name }}
        </button>
      </div>
    </div>
    <p class="lead">{{ ds.question }}</p>
    <div class="facts">
      <p>
        <b>{{ ds.size.toLocaleString('ko-KR') }}행 · 입력 {{ ds.keys.length - 1 }}열 · 정답 1열</b>
      </p>
      <p v-if="ds.labels.length === 2">
        찾으려는 쪽은 <strong>{{ ds.labels[positive(d)] }}({{ positive(d) }})</strong>입니다.
      </p>
      <p class="note">
        {{
          ['neighbors', 'regtree', 'svr'].includes(view) && d === 'penguins'
            ? '세 열 중 날개 길이만 입력으로 사용합니다.'
            : ds.note
        }}
      </p>
    </div>
    <Figure title="정답 분포">
      <div v-if="'edges' in ds" class="hist">
        <div v-for="(n, i) in ds.counts" :key="i">
          {{ +ds.edges[i].toFixed(2) }} ~ {{ +ds.edges[i + 1].toFixed(2) }}{{ ds.unit }}
          <i :style="{ width: (80 * n) / Math.max(...ds.counts) + '%' }"></i> {{ n }}행
        </div>
      </div>
      <div v-else class="partition">
        <svg
          viewBox="0 0 600 71"
          role="img"
          :aria-label="ds.labels.map((n, i) => n + ' ' + ds.counts[i] + ds.unit).join(', ')"
        >
          <template v-for="(label, i) in ds.labels" :key="label">
            <rect
              :x="(600 * ds.counts.slice(0, i).reduce((a, b) => a + b, 0)) / ds.size"
              y="8"
              :width="(600 * ds.counts[i]) / ds.size - 2"
              height="16"
              :fill="'var(--c' + i + ')'"
            />
            <text
              :x="
                (600 * (ds.counts.slice(0, i).reduce((a, b) => a + b, 0) + ds.counts[i] / 2)) / ds.size
              "
              y="52"
              text-anchor="middle"
            >
              {{ label }} {{ ds.counts[i].toLocaleString('ko-KR') }}{{ ds.unit }}
            </text>
          </template>
        </svg>
        <div class="small-bars">
          <div v-for="(label, i) in ds.labels" :key="label">
            <b>{{ label }}</b>
            <svg viewBox="0 0 100 12" role="img" :aria-label="label + ' ' + ds.counts[i] + ds.unit">
              <rect width="100" height="12" fill="var(--area)" />
              <rect height="12" :width="(100 * ds.counts[i]) / ds.size" :fill="'var(--c' + i + ')'" />
            </svg>
            <span>{{ ds.counts[i].toLocaleString('ko-KR') }}{{ ds.unit }}</span>
          </div>
        </div>
      </div></Figure
    >
    <h3>앞에서 다섯 행</h3>
    <div class="scroll" tabindex="0">
      <table>
        <thead>
          <tr>
            <th v-for="(key, i) in ds.keys" :key="key">
              {{ ds.columns[i] }}<small>{{ key }}</small>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in ds.rows" :key="i">
            <td v-for="(v, j) in row" :key="j">{{ cell(d, j, v) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="note">
      출처 · {{ ds.source }}
      <a :href="ds.url" target="_blank" rel="noopener">원자료 설명</a>
      <a v-if="files[d]" :href="'./data/' + files[d]" download>CSV 받기</a>
    </p>
    <div class="terms">
      <Glossary term="특성" /><Glossary term="정답" /><Glossary v-if="d === 'titanic'" term="중앙값" />
    </div>
  </section>
</template>
