import { eventIterator } from "@orpc/server";
import { z } from "zod";

import { authProcedure } from "../init";

export const sse = authProcedure
  .route({
    method: "GET",
    path: "/sse",
    tags: ["SSE"],
    summary: "Server-Sent Events"
  })
  .input(
    z.object({
      clinicId: z.string()
    })
  )
  .output(
    eventIterator(
      z.object({
        type: z.enum(["APPOINTMENT_UPDATE", "SYSTEM_ALERT"]),
        data: z.any(),
        timestamp: z.date()
      })
    )
  )
  .handler(async function* ({ signal }) {
    while (!signal?.aborted) {
      const hasUpdates = Math.random() > 0.8;

      if (hasUpdates) {
        yield {
          type: "APPOINTMENT_UPDATE",
          data: { status: "NEW_BOOKING", id: Math.random().toString() },
          timestamp: new Date()
        };
      }

      await new Promise(resolve => setTimeout(resolve, 5000));
    }
    console.log("Client disconnected from stream");
  });
