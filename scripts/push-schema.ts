// Database Schema Push Script
// Run: npx tsx scripts/push-schema.ts
//
// This script pushes the database schema to Supabase using:
// 1. Prisma generate - generates the Prisma client
// 2. Supabase CLI push - pushes the schema directly to Supabase

import { execSync } from "child_process";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log("\n🚀 LeadFlowX Database Schema Push\n");

// Read .env file
const envPath = join(__dirname, "..", ".env");
let databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  try {
    const envContent = readFileSync(envPath, "utf-8");
    const match = envContent.match(/^DATABASE_URL="([^"]+)"/m);
    if (match) {
      databaseUrl = match[1];
      // Convert pooler connection to direct connection
      // From: postgresql://user:pass@host.pooler.supabase.com:6543/db?pgbouncer=true
      // To:   postgresql://user:pass@host.supabase.co:5432/db
      // Convert pooler connection to direct connection
      // From: postgresql://user:pass@host.pooler.supabase.com:6543/db?pgbouncer=true
      // To:   postgresql://user:pass@aws-1-eu-central-1.pooler.supabase.com:5432/db
      // The direct connection uses the same hostname but port 5432
      databaseUrl = databaseUrl
        .replace(":6543", ":5432")
        .replace("?pgbouncer=true", "");
      console.log("✅ Loaded DATABASE_URL from .env file\n");
    }
  } catch (err: any) {
    console.error("⚠️  Could not read .env file:", err.message);
  }
}

if (!databaseUrl) {
  console.error("❌ DATABASE_URL not found. Please set it in your .env file.");
  process.exit(1);
}

try {
  // Step 1: Generate Prisma Client
  console.log("📦 Generating Prisma Client...");
  execSync("npx prisma generate", { cwd: __dirname + "/..", stdio: "inherit" });
  console.log("✅ Prisma Client generated successfully\n");

  // Step 2: Apply migrations using Supabase CLI
  console.log("📤 Applying migrations to Supabase...");
  console.log("   Using: supabase migration up --db-url <DATABASE_URL>\n");

  // Use supabase migration up to apply all pending migrations
  execSync("supabase migration up --db-url " + databaseUrl + " --yes", {
    cwd: __dirname + "/..",
    stdio: "inherit",
  });

  console.log("\n✅ Database schema pushed successfully!\n");
  console.log("📊 Summary:");
  console.log("   • Prisma Client generated");
  console.log("   • Supabase database updated");
  console.log("   • Website builder tables added (websites, website_submissions)\n");
} catch (err: any) {
  console.error("\n❌ Schema push failed:", err.message);
  console.error("\n💡 Tip: Make sure Supabase CLI is installed and configured.");
  console.error("   Run: npm install -g supabase\n");
  process.exit(1);
}