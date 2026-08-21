import { defineConfig } from "prisma/config";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from .env file in project root
const envPath = path.resolve(__dirname, "..", ".env");
dotenv.config({ path: envPath });

export default defineConfig({
  schema: path.resolve(__dirname, "schema.prisma"),
  datasource: {
    url: process.env.DATABASE_URL!,
  },
  migrations: {
    // Moved from the deprecated `package.json#prisma.seed` (removed in Prisma 7).
    // Used by `prisma db seed` and the auto-seed after `prisma migrate reset`.
    seed: "npx tsx prisma/seed.ts",
  },
});