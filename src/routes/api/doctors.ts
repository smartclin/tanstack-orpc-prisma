import { createFileRoute } from "@tanstack/react-router";

import { prisma as db } from "@/db";

export const Route = createFileRoute("/api/doctors")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const clinicId = url.searchParams.get("clinicId");

        const doctors = await db.doctor.findMany({
          where: { clinicId: clinicId ?? undefined },
          include: {
            user: true,
            workingDays: true,
            appointments: true
          }
        });

        return Response.json(doctors);
      }
    }
  }
});
