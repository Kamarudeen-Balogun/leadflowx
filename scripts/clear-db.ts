import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.agentAction.deleteMany();
  await prisma.event.deleteMany();
  await prisma.duplicateLead.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.campaign.deleteMany();
  console.log("All data cleared from database");
}

main().finally(() => prisma.$disconnect());
