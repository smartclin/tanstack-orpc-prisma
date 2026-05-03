import { createFileRoute } from "@tanstack/react-router";

import { prisma } from "@/db";

export const Route = createFileRoute("/api/patients")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const clinicId = url.searchParams.get("clinicId");

        const patients = await prisma.patient.findMany({
          where: { clinicId: clinicId },
          include: {
            user: true,
            appointments: true
          }
        });

        return Response.json(patients);
      },
      POST: async ({ request }) => {
        const body = await request.json();
        const newPatient = await prisma.patient.create({ data: body });
        return Response.json(newPatient);
      }
    }
  }
});
