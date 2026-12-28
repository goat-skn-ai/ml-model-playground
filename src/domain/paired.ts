export function closeCounts(a: number, b: number) {
  return Math.abs(a - b) <= 2 * Math.sqrt(a + b)
}
