import { env } from "../lib/env";

const emailSupport = `support@${new URL(env.VITE_BASE_URL).host}`;

// We load it in vite.config.ts because they are originally from ENV_WEB_SERVER variables
declare const __BUILD_SOURCE_COMMIT__: string;

export const appConfig = Object.freeze({
  site: {
    author: "tsu!moe",
    basePath: new URL(env.VITE_BASE_URL).pathname,
    baseUrl: new URL(env.VITE_BASE_URL).origin,
    description:
      "An opinionated Vite Plus (Vite+) monorepo featuring TanStack Start, Paraglide.js (i18n), Hono, oRPC, drizzle-orm, better-auth, and more.",
    emailSupport,
    jurisdictionCountry: "the Republic of the Philippines",
    longName: "Batteries-Included TanStack Start Monorepo Boilerplate Template | tsu!stack",
    serverLocation: "Japan",
    shortName: "tsu!stack",
    url: env.VITE_BASE_URL,
    version: __BUILD_SOURCE_COMMIT__
  }
});
