import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
export default defineConfig({
  base: './',
  plugins: [vue()],
  worker: { format: 'es' },
  build: {
    rollupOptions: {
      output: {
        // 단원 파일이 실패한 Deep 화면의 원래 주소에 다시 의존하지 않게 분리한다.
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          if (/\/src\/deep\/(math|settings|records)\.ts$/.test(id)) return 'deep-common'
        },
      },
    },
  },
})
