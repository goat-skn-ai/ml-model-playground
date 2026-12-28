<script setup lang="ts">
import { computed } from 'vue'
import Figure from './Figure.vue'
import { rawTicks, foldAxis } from '../domain/plots'
import { fmt } from '../domain/model'
const p = defineProps<{
  series: number[][]
  labels: string[]
  title: string
  probability?: boolean
  inputs?: number[]
  discrete?: boolean
  suffix?: string
  name?: string
}>()
const marks = computed(() => (p.inputs ? rawTicks([p.inputs[0], p.inputs.at(-1)!]) : []))
const at = (v: number) => 104 + (430 * (v - p.inputs![0])) / (p.inputs!.at(-1)! - p.inputs![0])
const axis = computed(() => (p.probability ? foldAxis([0, 1]) : foldAxis(p.series.flat())))
const stepNumber = (i: number) => Math.max(1, Math.round((p.series[0].length * i) / 4))
const width = computed(() => (p.discrete ? Math.max(430, p.series[0].length * 144) : 430))
const x = (i: number) =>
  p.discrete
    ? 104 + (width.value * (i + 0.5)) / p.series[0].length
    : 104 + (430 * i) / (p.series[0].length - 1)
const y = (v: number) => 265 - (234 * (v - axis.value.low)) / (axis.value.high - axis.value.low)
const tick = (i: number) => axis.value.ticks[i]
</script>
<template>
  <p class="note" v-if="axis.low !== 0">
    점수 차이를 보기 쉽도록 세로축을 0이 아닌 {{ axis.low.toFixed(2) }}부터 표시했습니다.
  </p>
  <Figure :title="title"
    ><svg
      :viewBox="'0 0 ' + (width + 160) + ' 350'"
      :style="width > 440 ? { minWidth: width + 160 + 'px' } : undefined"
      class="plot"
      role="img"
      :aria-label="title"
    >
      <g v-for="i in [0, 1, 2, 3, 4]" :key="i">
        <path :d="'M104 ' + y(tick(i)) + 'H' + (104 + width)" stroke="var(--line)" />
        <text x="96" :y="y(tick(i)) + 6" text-anchor="end">{{ +tick(i).toFixed(2) }}</text>
        <text
          v-if="!probability && (!i || stepNumber(i) !== stepNumber(i - 1))"
          :x="x(stepNumber(i) - 1)"
          y="295"
          text-anchor="middle"
        >
          {{ stepNumber(i) }}
        </text>
      </g>
      <template v-if="discrete">
        <g v-for="(v, i) in inputs" :key="i" :transform="'translate(' + x(i) + ' 0)'">
          <text y="302" text-anchor="middle">{{ v }}{{ suffix }}</text>
          <g v-for="(s, j) in series" :key="j" :transform="'translate(' + (j ? 34 : -34) + ' 0)'">
            <path :d="'M0 265 V' + y(s[i])" :stroke="'var(--c' + j + ')'" stroke-width="4" />
            <circle v-if="!j" :cy="y(s[i])" r="6" fill="var(--c0)" />
            <rect v-else x="-6" :y="y(s[i]) - 6" width="12" height="12" fill="var(--c1)" />
            <text
              paint-order="stroke"
              stroke="var(--bg)"
              stroke-width="5"
              stroke-linejoin="round"
              :y="y(s[i]) - 11"
              text-anchor="middle"
            >
              {{ s[i].toFixed(3) }}
            </text>
          </g>
        </g>
      </template>
      <template v-else>
        <text v-for="v in marks" :key="'m' + v" :x="at(v)" y="295" text-anchor="middle">{{ v }}</text>
        <polyline
          v-for="(values, j) in series"
          :key="j"
          :points="values.map((v, i) => x(i) + ',' + y(v)).join(' ')"
          fill="none"
          :stroke="'var(--c' + j + ')'"
          :stroke-dasharray="['', '10 5', '2 4'][j]"
          stroke-width="3"
        />
      </template>
      <text :x="104 + width / 2" y="336" text-anchor="middle">{{ probability ? name : '트리 수' }}</text>
    </svg></Figure
  >
  <p v-for="(name, j) in labels" :key="name" class="note">
    {{ discrete ? ['원', '네모'][j] : ['실선', '파선', '점선'][j] }} · {{ name
    }}<template v-if="!probability">
      · 첫 점수 {{ fmt(series[j][0]) }} → 마지막 점수 {{ fmt(series[j].at(-1)!) }}</template
    >
  </p>
</template>
