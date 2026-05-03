import { prisma } from "../src/db";

async function main() {
  console.log("Attempting to connect to database...");
  try {
    const patientCount = await prisma.patient.count();
    console.log("✅ Success! Connected to the database.");
    console.log(`Found ${patientCount} patients in the database.`);
  } catch (error) {
    console.error("❌ Failed to connect to the database:");
    console.error(error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
