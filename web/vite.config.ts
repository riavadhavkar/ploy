import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
    // Allow opening the dev server through Vercel sandbox URLs (*.vercel.run).
    allowedHosts: [".vercel.run"],
    proxy: {
      "/api": "http://localhost:3001",
      "/voice": "http://localhost:3001",
      "/socket.io": { target: "http://localhost:3001", ws: true },
    },
  },
});
