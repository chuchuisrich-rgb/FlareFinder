import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  // The third parameter '' ensures we load all variables, including API_KEY
  const env = loadEnv(mode, (process as any).cwd(), '')

  return {
    plugins: [react()],
    define: {
      // This enables `process.env.API_KEY` to work in your code
      'process.env.API_KEY': JSON.stringify(env.API_KEY),
      // This prevents "process is not defined" crashes
      'process.env': {}
    }
  }
})