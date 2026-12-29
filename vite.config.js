import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Replit chooses the port and shows the running app through its own address, not localhost.
// Vite refuses unknown addresses unless they are listed here.
const network = {
  host: '0.0.0.0',
  port: Number(process.env.PORT) || 5173,
  allowedHosts: ['.replit.dev', '.replit.app'],
};

export default defineConfig({
  plugins: [react()],
  server: network,
  preview: network,
});
