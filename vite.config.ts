import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // ფარდობითი მისამართები — აპი მუშაობს ნებისმიერ ქვემისამართზე (მაგ. GitHub Pages)
  base: './',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
