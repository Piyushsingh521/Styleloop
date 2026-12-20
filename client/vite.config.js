import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  plugins: [tailwindcss()],
  server: {
    proxy: Object.fromEntries(
      ["/api", "/img", "/fonts"].map((k) => [k, "http://localhost:4000"]),
    ),
  },
});
