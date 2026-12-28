<script setup lang="ts">
import { power, format } from './settings'
import { computed } from 'vue'
const p = defineProps<{
  title: string
  series: number[][]
  labels: string[]
  log?: boolean
  stepped?: boolean
  start?: number
  mark?: number
  axis?: string
  limit?: number
}>()
const colors = ['var(--c0)', 'var(--c1)', 'var(--green)', '#9b70ce', '#bb537e']
const dash = ['', '9 4', '2 4', '10 4 2 4', '16 4 5 4']
const scale = (v: number) => (p.log ? Math.log10(Math.max(1e-8, v)) : v)
function interval(span: number) {
  const rough = span / 4
  const unit = 10 ** Math.floor(Math.log10(rough))
  return ([1, 2, 2.5, 5, 10].find((v) => v * unit >= rough) ?? 10) * unit
}
const ticks = computed(() => {
  const vals = p.series.flat().map(scale)
  const min = p.limit ? -p.limit : p.log ? Math.floor(Math.min(...vals)) : Math.min(0, ...vals)
  const max = p.limit ? p.limit : p.log ? Math.ceil(Math.max(...vals)) : Math.max(0, ...vals)
  const step = p.log ? Math.max(1, Math.ceil((max - min) / 5)) : interval(max - min || 1)
  const lo = p.log ? min : Math.floor(min / step) * step
  const count = Math.max(1, Math.ceil((max - lo) / step))
  return Array.from({ length: count + 1 }, (_, i) => +(lo + i * step).toPrecision(12))
})
const count = computed(() => Math.max(...p.series.map((s) => s.length)))
const xTicks = computed(() => {
  const first = p.start ?? 0,
    last = first + count.value - 1
  const step = Math.max(1, Math.ceil(interval(last || 1)))
  const ticks = [first]
  for (let i = step; i < last; i += step) if (i > first && last - i >= (last - first) / 9) ticks.push(i)
  if (last > first) ticks.push(last)
  return ticks
})
const x = (i: number) => 80 + (i * 450) / Math.max(1, count.value - 1)
function y(v: number) {
  const a = ticks.value[0],
    b = ticks.value.at(-1)!
  return 206 - (181 * (v - a)) / (b - a)
}
const valid = (v: number) => Number.isFinite(v) && (!p.limit || Math.abs(v) <= p.limit)
function path(s: number[]) {
  return s
    .map((v, i) => {
      if (!valid(v)) return ''
      const link = i && valid(s[i - 1])
      const py = y(scale(v))
      return link && p.stepped ? 'H' + x(i) + 'V' + py : (link ? 'L' : 'M') + x(i) + ' ' + py
    })
    .join(' ')
}
function tick(v: number) {
  if (p.log) return power(v)
  return Math.abs(v) >= 1e6 ? format(v) : String(v)
}
</script>
<template>
  <figure class="graph">
    <figcaption>{{ title }}{{ log ? ' · 로그 눈금' : '' }}</figcaption>
    <svg viewBox="-45 0 610 272" role="img" :aria-label="title">
      <g v-for="t in ticks" :key="t" :transform="'translate(0,' + y(t) + ')'">
        <path d="M80 0H530" stroke="var(--line)" />
        <text x="73" y="5" text-anchor="end">{{ tick(t) }}</text>
      </g>
      <g v-for="(s, i) in series" :key="i" :stroke="colors[i]" fill="none">
        <path :d="path(s)" stroke-width="3" :stroke-dasharray="dash[i]" />
        <circle v-if="valid(s[0])" :cx="x(0)" :cy="y(scale(s[0]))" r="3" :fill="colors[i]" />
        <circle
          v-if="mark !== undefined && i === series.length - 1"
          :cx="x(mark)"
          :cy="y(scale(s[mark]))"
          r="6"
          fill="var(--bg)"
          stroke-width="3"
        />
        <circle
          v-if="valid(s.at(-1)!)"
          :cx="x(s.length - 1)"
          :cy="y(scale(s.at(-1)!))"
          r="3"
          :fill="colors[i]"
        />
      </g>
      <g v-for="t in xTicks" :key="t" :transform="'translate(' + x(t - (start ?? 0)) + ',206)'">
        <path d="M0 0V6" stroke="var(--sub)" />
        <text y="26" text-anchor="middle">{{ t }}</text>
      </g>
      <text x="305" y="262" text-anchor="middle">{{ axis || '갱신 횟수' }}</text>
    </svg>
    <div class="legend">
      <span v-for="(l, i) in labels" :key="l"
        ><svg width="40" height="12">
          <path d="M0 6H40" :stroke="colors[i]" :stroke-dasharray="dash[i]" stroke-width="3" />
        </svg>
        {{ l }}</span
      >
    </div>
    <small v-if="log"
      >로그 눈금에서 같은 간격은 같은 배수의 변화를 뜻합니다. 0을 포함해 10⁻⁸보다 작은 손실은 10⁻⁸에
      표시합니다.</small
    >
  </figure>
</template>
