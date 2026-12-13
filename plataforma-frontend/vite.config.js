import { defineConfig, loadEnv } from 'vite'
import process from 'node:process'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const provider = env.VITE_BACKEND_PROVIDER || 'convex'
  if (!['convex', 'spring'].includes(provider)) throw new Error('Proveedor desconocido')
  const key = provider === 'convex' ? 'VITE_CONVEX_URL' : 'VITE_APP_API_URL'
  if (mode !== 'test' && !env[key]) throw new Error('Falta configurar ' + key)
  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@backend': fileURLToPath(new URL('./src/services/providers/' + provider + 'Provider.js', import.meta.url)),
      },
    },
  }
})
