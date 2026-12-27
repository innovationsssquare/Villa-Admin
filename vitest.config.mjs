import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { transformWithOxc } from "vite";
import react from "@vitejs/plugin-react";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function treatNextJsFilesAsJsx() {
  return {
    name: "treat-nextjs-js-as-jsx",
    enforce: "pre",
    async transform(code, id) {
      const cleanId = id.split("?")[0];
      if (!cleanId.endsWith(".js")) return null;
      if (/[\\/]node_modules[\\/]/.test(cleanId)) return null;
      const result = await transformWithOxc(code, cleanId, {
        lang: "jsx",
        jsx: { runtime: "automatic" },
        sourceType: "module",
      });
      return { code: result.code, map: result.map };
    },
  };
}

export default defineConfig({
  plugins: [treatNextJsFilesAsJsx(), react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.js"],
    globals: true,
    css: false,
    include: ["tests/**/*.vitest.jsx", "tests/**/*.vitest.js"],
    restoreMocks: true,
    clearMocks: true,
  },
});
