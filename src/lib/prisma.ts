import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const connectionString = process.env.DATABASE_URL!;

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
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;