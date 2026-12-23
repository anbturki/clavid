import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { copyExamples } from "./examples.build.ts";

const root = import.meta.dirname;

const examples = (): Plugin => ({
  name: "clavid-examples",
  closeBundle: () => copyExamples(resolve(root, "../../examples"), resolve(root, "dist/examples")),
});

export default defineConfig({
  build: { license: { fileName: "licenses.md" } },
  plugins: [react(), tailwindcss(), examples()],
  resolve: { alias: { "@": resolve(root, "src") } },
  input: { editor: resolve(root, "index.html"), preview: resolve(root, "preview.html") },
});
