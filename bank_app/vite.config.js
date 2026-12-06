import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // lets Vite understand JSX and update components in the browser as you edit them
  plugins: [react()],
  // same address as before; the local API only accepts requests from http://localhost:3000
  server: { port: 3000, strictPort: true },
});
