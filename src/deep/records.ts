export function record<T>(run: T, compatible: (other: T) => boolean) {
  const key = 'ml1:deep-runs'
  const all: T[] = JSON.parse(localStorage.getItem(key) || '[]')
  localStorage.setItem(key, JSON.stringify([run, ...all].slice(0, 50)))
  return all.find(compatible)
}

import type { FashionConfig } from './fashion'
import { format } from './settings'
export function fashionSummary({
  c,
  best,
  accuracy,
}: {
  c: FashionConfig
  best: number
  accuracy: number[]
}) {
  return `${c.size.toLocaleString('ko-KR')}장 · 필터 ${c.k}개 · 학습률 ${c.lr} · Dropout ${c.dropout} · 총 ${c.epochs}에폭 · ${best}에폭 검증 정확도 ${format(accuracy[best - 1])}`
}
