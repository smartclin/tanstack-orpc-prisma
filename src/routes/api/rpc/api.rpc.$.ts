import "#/polyfill";

import { RPCHandler } from "@orpc/server/fetch";
import { createFileRoute } from "@tanstack/react-router";

import { createLogger, LOGGER_CATEGORIES } from "#/lib/logger";
import { createContext } from "#/orpc/context";
import { appRouter } from "#/orpc/router";

const handler = new RPCHandler(appRouter);

async function handle({ request }: { request: Request }) {
  const logger = createLogger([...LOGGER_CATEGORIES.SERVER_API]);
  const { response } = await handler.handle(request, {
    prefix: "/api/rpc",
    context: await createContext(logger)
  });

  return response ?? new Response("Not Found", { status: 404 });
}

export const Route = createFileRoute("/api/rpc/api/rpc/$")({
  server: {
    handlers: {
      HEAD: handle,
      GET: handle,
      POST: handle,
      PUT: handle,
      PATCH: handle,
      DELETE: handle
    }
  }
});
