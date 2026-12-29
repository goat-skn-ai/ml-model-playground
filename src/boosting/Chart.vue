<script setup lang="ts">
import { measure } from '../deep/measure'
const props = defineProps<{
  title: string
  labels: string[]
  values: number[]
  focus?: number
  lines?: number[][]
  trees?: boolean
}>()
const { plot, width: w, font: f } = measure()
const x = (i: number) => 44 + ((w.value - 106) * i) / 79
const y = (v: number) => 200 - v * 155
const trees = [
  [
    [0.5, 0],
    [0.25, 1],
    [0.75, 1],
    [0.125, 2],
    [0.375, 2],
    [0.625, 2],
    [0.875, 2],
  ],
  [
    [0.35, 0],
    [0.15, 1],
    [0.55, 1],
    [0.35, 2],
    [0.75, 2],
    [0.6, 3],
    [0.9, 3],
  ],
]
</script>
<template>
  <svg
    ref="plot"
    width="100%"
    :height="lines ? 245 : 340"
    role="img"
    :aria-label="title"
    :font-size="Math.max(14, f)"
    fill="currentColor"
  >
    <template v-if="lines">
      <g v-for="tick in [0, 0.5, 1]" :key="tick">
        <text x="6" :y="y(tick) + 5">{{ tick }}</text>
        <path :d="'M44 ' + y(tick) + 'H' + x(79)" stroke="var(--edge)" />
      </g>
      <g v-for="i in [0, 20, 40, 60, 79]" :key="i">
        <text :x="x(i)" y="226" text-anchor="middle">{{ i }}</text>
      </g>
      <g v-for="(color, k) in ['var(--green)', 'var(--link)']" :key="color" :stroke="color">
        <text :x="x(79) + 10" :y="k ? 177 : 204" :fill="color" stroke="none">
          {{ k ? '검증' : '학습' }}
        </text>
        <polyline
          :points="lines.map((d) => x(d[0]) + ',' + y(d[k + 1])).join(' ')"
          fill="none"
          stroke-width="3"
          :stroke-dasharray="k ? '6 3' : undefined"
        />
        <circle
          v-for="d in lines"
          :key="d[0]"
          :cx="x(d[0])"
          :cy="y(d[k + 1])"
          r="4"
          :fill="k ? 'var(--bg)' : color"
        />
      </g>
    </template>
    <template v-else-if="props.trees">
      <g v-for="(nodes, j) in trees" :key="j" :transform="'translate(0 ' + (j * 155 + 24) + ')'">
        <text x="8">{{ labels[j] }}</text>
        <g v-for="([a, b], i) in nodes" :key="i">
          <path
            v-if="i"
            :d="
              'M' +
              a * w +
              ' ' +
              b * 38 +
              'L' +
              nodes[j ? Math.floor((i - 1) / 2) * 2 : Math.floor((i - 1) / 2)][0] * w +
              ' ' +
              (b - 1) * 38
            "
            stroke="var(--edge)"
            stroke-width="2"
          />
        </g>
        <circle
          v-for="([a, b], i) in nodes"
          :key="i"
          :cx="a * w"
          :cy="b * 38"
          :r="(j ? [1, 3, 5, 6] : [3, 4, 5, 6]).includes(i) ? 8 : 14"
          :fill="(j ? [1, 3, 5, 6] : [3, 4, 5, 6]).includes(i) ? 'var(--green)' : 'var(--bg)'"
          stroke="var(--green)"
          stroke-width="2"
        />
        <text
          v-for="(idx, k) in j ? [0, 2, 4] : [0, 1, 2]"
          :key="'n' + idx"
          :x="nodes[idx][0] * w"
          :y="nodes[idx][1] * 38 + 5"
          text-anchor="middle"
        >
          {{ k + 1 }}
        </text>
      </g>
    </template>
  </svg>
</template>
