# Project Guide: Smart Clinic Management System

## Overview
This platform is a high-performance, full-stack clinical management system built for pediatric and lactation clinics. It is designed for maximum type safety, clinical efficiency, and modular scalability.

## Tech Stack
- **Framework:** [TanStack Start](https://tanstack.com/start) (Full-stack React with file-based routing and SSR)
- **Communication:** [oRPC](https://orpc.sh/) (Type-safe RPC layer)
- **Database:** [Prisma](https://www.prisma.io/) with [Neon](https://neon.tech/) (PostgreSQL)
- **Authentication:** [Better-Auth](https://better-auth.com/)
- **State Management:** [TanStack Store](https://tanstack.com/store) & [TanStack Query](https://tanstack.com/query)
- **Logging:** [Logtape](https://logtape.org/) (Structured logging)
- **Monitoring:** [Sentry](https://sentry.io/) (Error tracking and performance monitoring)
- **AI Integration:** [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) & [Vercel AI SDK](https://sdk.vercel.ai/)
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/) & [Shadcn UI](https://ui.shadcn.com/)

## Architecture
The system follows a strict request-response flow for high reliability:
1. **Client (UI):** TanStack Start components utilizing TanStack Query for data fetching.
2. **RPC Layer (oRPC):** Handles request validation (Zod) and routes calls to business logic.
3. **Business Logic (Functions):** Domain-specific handlers located in `src/functions/`.
4. **Data Layer (Prisma):** Typed database interactions.
5. **Observability:** Logtape captures structured logs, which are piped to the console and Sentry.

## Directory Structure
- `/src/components`: UI components, including Shadcn UI and domain-specific blocks.
- `/src/routes`: File-based routing for TanStack Start.
- `/src/orpc`: oRPC configuration, contracts, and router registration.
- `/src/functions`: Core business logic (Mutations/Queries).
- `/src/schemas`: Zod schemas for all clinical data and API inputs.
- `/src/lib`: Shared utilities, including `auth.ts`, `logger.ts`, and `sentry/`.
- `/src/mcp`: AI tools and MCP server implementation for clinical assistance.
- `/src/store`: Client-side state management using TanStack Store.
- `/src/types`: TypeScript type definitions (including auto-generated Prisma interfaces).

## Developer Workflow

### 1. Adding a New Clinical Feature
1. **Define Schema:** Create a Zod schema in `src/schemas/`.
2. **Implement Logic:** Add a query or mutation in `src/functions/`.
3. **Define Contract:** (Optional but recommended) Add the procedure to `src/orpc/contracts.ts`.
4. **Register Router:** Update the corresponding file in `src/orpc/router/` to export the new functionality.
5. **UI Integration:** Use the generated `orpc` utility in your components:
   ```typescript
   const { data } = orpc.patient.getById.useQuery({ id: '...' });
   ```

### 2. Clinical Data Consistency
All critical multi-step operations **must** be wrapped in a Prisma transaction to ensure atomicity.
```typescript
await db.$transaction(async (tx) => {
  await tx.vitalSigns.create({ data: { ... } });
  await tx.medicalRecords.update({ where: { ... }, data: { ... } });
});
```

### 3. Error Handling & Logging
Use the domain-specific loggers from `src/lib/logger.ts` for structured logging.
```typescript
import { domainLoggers } from "#/lib/logger";

domainLoggers.clinical.info("Patient check-in", { patientId: '...' });
```
Errors should be captured using Sentry for production monitoring:
```typescript
import * as Sentry from "@sentry/tanstackstart-react";

try {
  // logic
} catch (error) {
  Sentry.captureException(error);
  throw error;
}
```

### 4. Database Management
- **Generate Client:** `bun run db:generate`
- **Create Migration:** `bun run db:migrate`
- **Push Changes:** `bun run db:push` (use carefully in dev)
- **View Data:** `bun run db:studio`

## Key Commands
- `pnpm dev`: Start the development server (runs with Sentry instrumentation).
- `pnpm build`: Create a production build.
- `pnpm check`: Run Biome linting and formatting checks.
- `pnpm ui <component>`: Add a new Shadcn UI component.
- `pnpm test`: Run Vitest tests.

## Performance Monitoring
The system uses Sentry spans for tracking route transitions and expensive clinical calculations. Check `src/lib/route-analytics.tsx` for implementation details.
