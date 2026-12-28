export function record<T>(run: T, compatible: (other: T) => boolean) {
  const key = 'ml1:deep-runs'
  const all: T[] = JSON.parse(localStorage.getItem(key) || '[]')
  localStorage.setItem(key, JSON.stringify([run, ...all].slice(0, 50)))
  return all.find(compatible)
}
