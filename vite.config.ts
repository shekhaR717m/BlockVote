import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    open: "http://localhost:8080", // browser yahi dikhayega
    middlewareMode: false,

    proxy: {
      "/": {
        target:
          "https://ppl-ai-code-interpreter-files.s3.amazonaws.com/web/direct-files/c0de608c38bcb064169ba09283450d15/6e17021a-2732-4b78-bd0e-ec4a6a1daebb",
        changeOrigin: true,
        rewrite: (path) =>
          path === "/" ? "/index.html" : path,
      },
    },
  },

  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),

  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
