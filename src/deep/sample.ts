// 각 구간의 최솟값과 최댓값을 원래 시간 순서로 남긴다.
export function indices(s: number[], width: number) {
  const stride = Math.ceil(s.length / Math.max(1, width)),
    out = new Set([0])
  for (let i = 0; i < s.length; i += stride) {
    let lo = i,
      hi = i
    for (let j = i + 1; j < Math.min(i + stride, s.length); j++) {
      if (s[j] < s[lo]) lo = j
      if (s[j] > s[hi]) hi = j
    }
    out.add(Math.min(lo, hi))
    out.add(Math.max(lo, hi))
  }
  out.add(s.length - 1)
  return Array.from(out)
}
