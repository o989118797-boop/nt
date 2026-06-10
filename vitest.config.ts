import { defineWorkersConfig } from "@cloudflare/vitest-pool-workers/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineWorkersConfig({
  plugins: [tsconfigPaths()],
  test: {
    deps: {
      optimizer: {
        ssr: {
          include: ["@remix-run/cloudflare"],
        },
      },
    },
    include: ["test/**/*.test.ts"],
    poolOptions: {
      singleWorker: true,
      workers: {
        wrangler: { configPath: "./wrangler.jsonc" },
      },
    },
  },
});
