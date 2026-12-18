import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // proxy: { '/api': 'http://localhost:5000' }, // the browser talks to one origin, so no CORS issues
    proxy: { '/api': 'https://ml-jobe-backend.onrender.com/' }, // the browser talks to one origin, so no CORS issues
  },
});