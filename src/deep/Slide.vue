<script setup lang="ts">
import { minus } from './settings'
const value = defineModel<number>({ required: true })
defineProps<{ label: string; min: number; max: number; step?: number }>()
</script>
<template>
  <label
    >{{ label }} · <b>{{ minus(value) }}</b><input
      type="range"
      :min="min"
      :max="max"
      :step="step ?? 0.1"
      v-model.number="value"
  /></label>
</template>
