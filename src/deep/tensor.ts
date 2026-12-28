export const shapes = [[3], [1, 3], [2, 1], [2, 3], [3, 2], [3, 3], []]
export const ops = ['+', '-', '*', '/', '@', 'sum', 'mean', 'reshape', '.T']
export const shape = (s: number[]) => '(' + s.join(', ') + (s.length === 1 ? ',' : '') + ')'
export const size = (s: number[]) => s.reduce((a, b) => a * b, 1)
export const indices = (s: number[]) => Array.from({ length: size(s) }, (_, i) => i)
export function tensor(a: number[], b: number[], op: string, dim: number, target: number[]) {
  const rows = a.at(-2) ?? 1,
    cols = a.at(-1) ?? 1,
    n = b.at(-1) ?? 1,
    m = b.at(-2) ?? 1
  let out: number[] = [],
    error = ''
  const cells: { a: number[]; b: number[]; value: number }[] = []
  function push(x: number[], y: number[] = [], value = x[0] + 1) {
    cells.push({ a: x, b: y, value })
  }
  if (op === 'reshape') {
    if (size(a) !== size(target))
      error = '원소가 ' + size(a) + '개인데 새 모양에는 ' + size(target) + '개가 필요합니다.'
    else {
      out = target
      indices(a).forEach((i) => push([i]))
    }
  } else if (op === '.T') {
    out = [...a].reverse()
    indices(out).forEach((i) => push([(i % rows) * cols + Math.floor(i / rows)]))
  } else if (op === 'sum' || op === 'mean') {
    if (dim === 1 && a.length < 2) error = '이 배열에는 1번 축이 없습니다.'
    else {
      out = dim === 2 ? [] : a.filter((_, i) => i !== dim)
      for (const i of indices(out)) {
        const x = indices(a).filter((j) => !out.length || (dim ? Math.floor(j / cols) : j % cols) === i)
        push(x, [], x.reduce((acc, k) => acc + k + 1, 0) / (op === 'mean' ? x.length : 1))
      }
    }
  } else if (op === '@') {
    if (!a.length || !b.length) error = '행렬곱에는 양쪽 모두 축이 하나 이상 필요합니다.'
    else if (cols !== b[0])
      error = '앞 배열의 열 ' + cols + '개와 뒤 배열의 행 ' + b[0] + '개가 달라 곱할 수 없습니다.'
    else {
      out = [...a.slice(0, -1), ...b.slice(1)]
      const width = b[1] ?? 1
      for (const i of indices(out)) {
        const x = indices([cols]).map((j) => Math.floor(i / width) * cols + j),
          y = indices([cols]).map((j) => j * width + (i % width))
        push(
          x,
          y,
          x.reduce((s, k, j) => s + (k + 1) * (y[j] + 7), 0),
        )
      }
    }
  } else {
    const mismatch = (x: number, y: number) => x !== y && x !== 1 && y !== 1
    const bad = mismatch(cols, n)
    if (bad || mismatch(rows, m))
      error =
        (bad ? '마지막' : '첫 번째') +
        ' 축의 길이가 서로 다릅니다. 길이는 각각 ' +
        (bad ? cols : rows) +
        ', ' +
        (bad ? n : m) +
        '이며 어느 쪽도 1이 아닙니다.'
    else {
      const width = Math.max(cols, n)
      out = [Math.max(rows, m), width].slice(2 - Math.max(a.length, b.length))
      for (const i of indices(out)) {
        const r = Math.floor(i / width),
          j = i % width,
          x = (r % rows) * cols + (j % cols),
          y = (r % m) * n + (j % n)
        const u = x + 1,
          v = y + 7
        push([x], [y], op === '+' ? u + v : op === '-' ? u - v : op === '*' ? u * v : u / v)
      }
    }
  }
  return { out, error, cells }
}
