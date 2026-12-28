<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import data from './points.json'
const props = defineProps<{ grid?: number[] }>()
const show = ref(true),
  canvas = ref<HTMLCanvasElement>()
watchEffect(() => {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, 960, 720)
  props.grid?.forEach((p, i) => {
    ctx.fillStyle = 'rgb(' + [195 + 60 * p, 223 - 13 * p, 255 - 77 * p].join(',') + ')'
    ctx.fillRect((i % 96) * 10, Math.floor(i / 96) * 10, 10, 10)
  })
  function plot(x: number[], labels: number[], train: boolean) {
    if (!ctx) return
    labels.forEach((v, i) => {
      const a = (x[i * 2] + 3) * 160,
        b = (3 - x[i * 2 + 1]) * 120
      ctx.beginPath()
      if (train) ctx.arc(a, b, 9, 0, Math.PI * 2)
      else ctx.rect(a - 4, b - 4, 8, 8)
      ctx.fillStyle = v ? '#a43a00' : '#104895'
      ctx.fill()
      if (train) {
        ctx.lineWidth = 3
        ctx.strokeStyle = '#fff'
        ctx.stroke()
      }
    })
  }
  if (show.value) plot(data.X_val, data.y_val, false)
  plot(data.X_train, data.y_train, true)
})
</script>
<template>
  <figure>
    <figcaption>{{ grid ? '두 종류를 나누는 경계' : '학습점 80개와 검증점 520개' }}</figcaption>
    <canvas
      width="960"
      height="720"
      ref="canvas"
      :aria-label="
        grid ? '파란색과 주황색 점과 각 종류의 예측 확률 배경' : '종류별 색으로 구분한 반달 모양 점'
      "
    /><small
      >원은 학습점, 네모는 검증점입니다.
      <span v-if="grid">배경이 파란색이나 주황색에 가까울수록 해당 종류일 확률이 큽니다.</span></small
    ><br /><label class="toggle-points"><input type="checkbox" v-model="show" /> 검증점 보기</label>
  </figure>
</template>
