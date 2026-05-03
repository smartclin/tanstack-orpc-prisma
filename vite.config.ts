// import { cloudflare } from "@cloudflare/vite-plugin";
import contentCollections from "@content-collections/vite";
import babel from "@rolldown/plugin-babel";
import { sentryTanstackStart } from "@sentry/tanstackstart-react/vite";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact, { reactCompilerPreset } from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

// import neon from "./neon-vite-plugin.ts";

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    devtools(),
    babel({ presets: [reactCompilerPreset()] }),
    // neon,
    // cloudflare({ viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    nitro({ rollupConfig: { external: [/^@sentry\//] } }),
    contentCollections(),
    sentryTanstackStart({
      org: "smart-clinic-mz",
      project: "javascript-tanstackstart-react",
      authToken: process.env.SENTRY_AUTH_TOKEN
      // Error handler for upload failures
    }),
    tanstackStart(),
    viteReact()
  ]
});

export default config;
