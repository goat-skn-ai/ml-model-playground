export const kernels = [
  [-1, 0, 1, -1, 0, 1, -1, 0, 1],
  [-1, -1, -1, 0, 0, 0, 1, 1, 1],
]
function grid(width: number, cell: (row: number, col: number) => number) {
  return Array.from({ length: width ** 2 }, (_, i) => cell(Math.floor(i / width), i % width))
}
export function convolution(image: number, kernel: number[], padding: number, stride: number) {
  const side = 7 + padding * 2,
    n = Math.floor((side - 3) / stride) + 1
  const pixels = grid(7, (y, x) => Number(image === 0 ? x >= 4 : image === 1 ? y >= 4 : x >= y))
  const input = grid(side, (y, x) =>
    x < padding || y < padding || x >= 7 + padding || y >= 7 + padding
      ? 0
      : pixels[(y - padding) * 7 + x - padding],
  )
  const patch = (row: number, col: number) =>
    grid(3, (y, x) => (row * stride + y) * side + col * stride + x)
  const z = grid(n, (i, j) => patch(i, j).reduce((sum, index, k) => sum + input[index] * kernel[k], 0))
  const relu = z.map((x) => Math.max(0, x)),
    pool = grid(Math.floor(n / 2), (i, j) => {
      const a = 2 * i * n + 2 * j
      return Math.max(relu[a], relu[a + 1], relu[a + n], relu[a + n + 1])
    })
  return { pixels, input, side, patch, n, z, relu, pool }
}
