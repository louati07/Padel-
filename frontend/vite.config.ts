import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Development server on port 3000 (npm run dev)
export default defineConfig({
  plugins: [react()],
  server: { port: 3000 },
  // three.js (580 kB) is a separate file, loaded only near the 3D section of the home page
  build: { chunkSizeWarningLimit: 600 },
});
