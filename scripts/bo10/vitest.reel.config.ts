import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { environment: 'node', include: ['scripts/bo10/*.reel.ts'] } })
