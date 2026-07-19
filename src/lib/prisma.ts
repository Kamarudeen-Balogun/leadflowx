import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Build a serverless-safe connection string.
//
// On Vercel each warm lambda instantiates its own PrismaClient. Prisma's default
// pool is `num_cpus * 2 + 1` connections PER client, so a handful of concurrent
// lambdas quickly exceeds Supabase's pooler cap (pool_size: 15) → the observed
// "max clients reached in session mode" outage. When we connect through the
// pgbouncer transaction pooler we must pin each client to a single connection.
function buildConnectionString(): string {
  const raw = process.env.DATABASE_URL!;
  try {
    const url = new URL(raw);
    const isPooled =
      url.port === "6543" || url.searchParams.get("pgbouncer") === "true";
    if (isPooled) {
      url.searchParams.set("pgbouncer", "true");
      // One connection per lambda: many lambdas × 1 stays under pool_size.
      if (!url.searchParams.has("connection_limit")) {
        url.searchParams.set("connection_limit", "1");
      }
      // Fail fast instead of hanging when the pool is momentarily saturated.
      if (!url.searchParams.has("pool_timeout")) {
        url.searchParams.set("pool_timeout", "20");
      }
    }
    return url.toString();
  } catch {
    return raw;
  }
}

const connectionString = buildConnectionString();

// Get log level from environment, default to "error" in production
const getLogLevel = () => {
  const logLevel = process.env.LOG_LEVEL?.toLowerCase();
  if (process.env.NODE_ENV === "production") {
    // In production, only show errors unless explicitly set
    if (logLevel === "debug" || logLevel === "info" || logLevel === "warn") {
      return [{ level: logLevel, emit: "event" }];
    }
    return [{ level: "error", emit: "event" }];
  }
  // In development, show all logs by default
  if (logLevel === "none") {
    return [];
  }
  if (logLevel === "debug" || logLevel === "info" || logLevel === "warn") {
    return [{ level: logLevel, emit: "event" }];
  }
  return [
    { level: "query", emit: "event" },
    { level: "error", emit: "event" },
    { level: "warn", emit: "event" },
  ];
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: getLogLevel() as any,
    datasources: { db: { url: connectionString } },
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;