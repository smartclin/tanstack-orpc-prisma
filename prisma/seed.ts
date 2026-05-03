import "dotenv/config";

import { prisma } from "../src/db";
import { logger } from "../src/lib/logger";
import baseSeed from "./seed/seed";
import drugSeed from "./seed/seed-drugs";
import wfaSeed from "./seed/seed-wfa";

// const prisma = new PrismaClient({
//   accelerateUrl: process.env.DATABASE_URL ?? ''
// }).$extends(withAccelerate());

export type PrismaSeedClient = typeof prisma;

/**
 * Master seed runner
 */
async function runAllSeeds(prisma: PrismaSeedClient): Promise<void> {
  logger.info("🚀 Starting Master Seeding Orchestration...");

  await baseSeed(prisma);
  logger.info("✅ Base Data (Clinic / Faker) Seeded");
  logger.debug("--------------------------------------------------");

  await drugSeed(prisma);
  logger.info("✅ NICU Drug Database Seeded");
  logger.debug("--------------------------------------------------");

  await wfaSeed(prisma);
  logger.info("✅ WHO WFA (JSON) Seeded");
  logger.debug("--------------------------------------------------");

  logger.info("🎉 All seeds completed successfully!");
}

runAllSeeds(prisma)
  .then(() => prisma.$disconnect())
  .catch(async error => {
    logger.error("seed_error", error);
    await prisma.$disconnect();

    process.exit(1);
  });
/** await db.$disconnect();

    process.exit(1);
  });
 * Top-level execution (Node / pnpm / pnpm safe)
 */
// (async (): Promise<void> => {
//   try {
//     await runAllSeeds(prisma);
//     console.log("🔌 Database connection closed");
//     process.exit(0);
//   } catch (error) {
//     console.error("❌ Master Seeding failed:", error);
//     process.exitCode = 1;
//   } finally {
//     await prisma.$disconnect();
//   }
// })();
