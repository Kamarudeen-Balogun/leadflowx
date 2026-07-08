import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { readFileSync } from "fs";
import { join } from "path";

const globalForPrisma = global as unknown as { prisma: PrismaClient | undefined };

const connectionString = process.env.DATABASE_URL!;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

async function main() {
  console.log("Starting database migration...");
  
  // Read the migration SQL file
  const migrationPath = join(__dirname, "..", "prisma", "migrations", "20260704022549_add_workflow_engine_and_social_accounts", "migration.sql");
  const migrationSql = readFileSync(migrationPath, "utf-8");
  
  // Split the SQL statements
  const statements = migrationSql
    .split(";")
    .map(stmt => stmt.trim())
    .filter(stmt => stmt.length > 0);
  
  console.log(`Found ${statements.length} SQL statements to execute`);
  
  // Execute each statement
  for (const statement of statements) {
    try {
      await prisma.$executeRawUnsafe(statement);
      console.log(`✓ Executed: ${statement.substring(0, 50)}...`);
    } catch (error) {
      console.error(`Error executing statement: ${statement.substring(0, 50)}...`);
      console.error(error);
    }
  }
  
  console.log("Migration completed!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
