import { copyFileSync } from "fs";
import dts from "unplugin-dts/vite";
import { defineConfig } from "vite";
import { coverageConfigDefaults } from "vitest/config";

export default defineConfig({
  build: {
    emptyOutDir: false,
    lib: {
      entry: { index: "src/index", setup: "src/setup" },
      formats: ["es"],
    },
    minify: false,
    rolldownOptions: {
      external: [
        "prosemirror-model",
        "prosemirror-state",
        "prosemirror-view",
        "stringify-object",
        "vitest",
      ],
    },
    // Node 20 is the floor; ES2023 is the newest it fully supports.
    target: "es2023",
  },
  plugins: [
    dts({
      bundleTypes: true,
      exclude: ["src/setup.ts", "src/matchers.d.ts", "node_modules/**"],
      include: ["src"],
    }),
    {
      closeBundle: (): void => {
        copyFileSync("src/matchers.d.ts", "dist/setup.d.ts");
      },
      name: "setup-dts",
    },
  ],
  test: {
    coverage: {
      // Vitest 2 and 3 also report files that no test loads.
      exclude: [...coverageConfigDefaults.exclude, "typecheck/**"],
    },
    // Vitest empties CSS imports by default, `?raw` ones included; the tester
    // injects prosemirror-view's stylesheet, so it needs the real contents.
    css: { include: [/prosemirror-view\/style\/prosemirror\.css/u] },
    environment: process.env["VITEST_ENVIRONMENT"] ?? "jsdom",
    mockReset: true,
    setupFiles: ["src/setup.ts", "tests/consoleGuard.ts"],
  },
});
