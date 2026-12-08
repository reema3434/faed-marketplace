import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// الواجهة على 5173 وتمرّر /api و/uploads إلى خادم Express (PORT من .env، الافتراضي 3001)
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const api = `http://localhost:${env.PORT || process.env.PORT || 3001}`;
  return { plugins: [react()], server: { proxy: { '/api': api, '/uploads': api } } };
});
