import { searchCode } from './domain/searchCode'
import type { Search } from './domain/search'
import { code } from './domain/code'
import type { Config, ModelId } from './domain/model'
const indexURL = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/'
const progress = (message: string) => postMessage({ type: 'progress', message })
async function prepare() {
  progress('1/4 · 파이썬 실행 환경을 받는 중')
  const url = indexURL + 'pyodide.mjs'
  const { loadPyodide } = await import(/* @vite-ignore */ url)
  const py = await loadPyodide({ indexURL, stdout: () => {} })
  progress('2/4 · 표를 다루는 pandas 준비 중')
  await py.loadPackage('pandas')
  progress('3/4 · 모델을 학습할 scikit-learn 준비 중')
  await py.loadPackage('scikit-learn')
  progress('4/4 · 데이터와 계산 도구 확인 중')
  for (const file of ['titanic.csv', 'penguins.csv']) {
    const response = await fetch(new URL('../data/' + file, self.location.href).href)
    if (!response.ok) throw Error('데이터 파일을 열 수 없습니다. HTTP ' + response.status)
    py.FS.writeFile(file, await response.text())
  }
  await py.runPythonAsync('import json, pandas, sklearn, sklearn.tree, sklearn.metrics')
  // 다항 회귀만 scikit-learn 1.10의 밀집 행렬 최소제곱 기준에 맞춘다.
  await py.runPythonAsync(`
from contextlib import contextmanager
from scipy import linalg

@contextmanager
def stable_polynomial():
    original = linalg.lstsq
    def solve(a, b, **kwargs):
        return original(a, b, **dict(kwargs, cond=1e-6))
    try:
        linalg.lstsq = solve
        yield
    finally:
        linalg.lstsq = original
`)
  postMessage({ type: 'ready' })
  return py
}
const fail = (error: unknown) => postMessage({ type: 'error', message: String(error) })
const ready = prepare().catch(fail)
self.onmessage = async ({
  data,
}: {
  data: { search: Search } | { model: ModelId; configs: Config[]; final: boolean }
}) => {
  try {
    const runtime = await ready
    if ('search' in data) {
      const source = searchCode(data.search, true)
      const result = JSON.parse(
        await runtime.runPythonAsync(source + '\njson.dumps(result, allow_nan=False)'),
      )
      postMessage({ type: 'search', result, last: true })
      return
    }
    for (const [index, config] of data.configs.entries()) {
      progress(
        index +
          1 +
          '/' +
          data.configs.length +
          (data.final ? ' · 마지막 평가 중' : ' · 학습하고 점수를 계산하는 중'),
      )
      const source = code(config, data.final ? 'final' : 'run', true)
      const program =
        config.model === 'poly'
          ? 'with stable_polynomial():\n    exec(' + JSON.stringify(source) + ')'
          : source
      const result = JSON.parse(
        await runtime.runPythonAsync(program + '\njson.dumps(result, allow_nan=False)'),
      )
      postMessage({ type: 'result', index, result, last: index === data.configs.length - 1 })
    }
  } catch (error) {
    fail(error)
  }
}
