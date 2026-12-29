import { screen } from '../deep/screen'
import type { Component } from 'vue'
function entry(name: string, intro: string, load: () => Promise<{ default: Component }>) {
  return { name, intro, href: '#/' + name.toLowerCase(), page: screen(name, load, '예시') }
}
export const examples: ReturnType<typeof entry>[] = [
  entry(
    'XGBoost',
    '앞선 예측을 조금씩 고치면서 너무 큰 변화와 복잡한 규칙을 제한합니다.',
    () => import('./XGBoost'),
  ),
  entry(
    'LightGBM',
    '값을 구간으로 묶고 오차를 가장 많이 줄일 수 있는 곳부터 나눕니다.',
    () => import('./LightGBM'),
  ),
  entry(
    'CatBoost',
    '글자로 된 열을 스스로 처리하고 같은 층에서 같은 질문으로 나눕니다.',
    () => import('./CatBoost'),
  ),
]
export const exampleNamed = (name: string) => examples.find((e) => e.name === name)
