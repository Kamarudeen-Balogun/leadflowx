import { test, before } from "node:test";
import assert from "node:assert/strict";

// Regression tests for SEC-009 — cross-tenant notification/PII hijack via the
// GLOBAL Telegram chat-ID registry.
//
// sendTelegramNotification(notification, organizationId) fetched the org's own
// chats but then ALSO appended the env TELEGRAM_CHAT_ID and the GLOBAL
// appSettings `telegram_chat_ids` list. That global list is writable by ANY
// authenticated user (from ANY org) via POST /api/telegram -> addChatId(), so
// every org's lead notifications — lead names plus a "View Lead" deep link —
// fanned out to unrelated tenants who had registered their chat id.
//
// The fix routes delivery through resolveTelegramChatIds(): an org-scoped
// notification reaches ONLY that org's connected chats and NEVER the global
// registry; the global env/appSettings registry is reserved for system/no-org
// alerts (organizationId omitted).
//
// telegram.ts imports ./prisma (reads DATABASE_URL at load) and ./settings-cache;
// a dummy DATABASE_URL is set before the dynamic import, and ENCRYPTION_KEY
// defensively (SEC-010 hard-fails without a key if the graph ever pulls it in).
// The chat-id sources are injected, so no real DB/Telegram work runs.
process.env.DATABASE_URL ||= "postgresql://user:pass@localhost:5432/testdb";
process.env.ENCRYPTION_KEY ||= "test-encryption-key-0123456789abcdef";

let resolveTelegramChatIds: (organizationId?: string, deps?: unknown) => Promise<string[]>;

before(async () => {
  ({ resolveTelegramChatIds } = await import("../../src/lib/telegram.ts"));
});

// Injected chat-id sources that record whether each was consulted.
function makeDeps({
  orgChats = [] as string[],
  globalChats = [] as string[],
}: {
  orgChats?: string[];
  globalChats?: string[];
} = {}) {
  const calls = { org: [] as string[], global: 0 };
  const deps = {
    getOrgChatIds: async (organizationId: string) => {
      calls.org.push(organizationId);
      return orgChats;
    },
    getGlobalChatIds: async () => {
      calls.global++;
      return globalChats;
    },
  };
  return { deps, calls };
}

test("THE EXPLOIT: an org-scoped notification reaches ONLY the org's chats, never the global registry", async () => {
  const { deps, calls } = makeDeps({
    orgChats: ["org-chat-1", "org-chat-2"],
    globalChats: ["attacker-registered-global-chat"],
  });

  const result = await resolveTelegramChatIds("org-1", deps);

  assert.deepEqual(result, ["org-chat-1", "org-chat-2"]);
  // The global operator registry is never even queried for an org notification…
  assert.equal(calls.global, 0, "org-scoped delivery must NOT read the global registry");
  // …so a chat id someone added globally can never receive another org's leads.
  assert.ok(!result.includes("attacker-registered-global-chat"));
  assert.deepEqual(calls.org, ["org-1"]);
});

test("a system/no-org alert falls back to the global operator registry", async () => {
  const { deps, calls } = makeDeps({
    orgChats: ["should-not-appear"],
    globalChats: ["ops-1", "ops-2"],
  });

  const result = await resolveTelegramChatIds(undefined, deps);

  assert.deepEqual(result, ["ops-1", "ops-2"]);
  assert.equal(calls.org.length, 0, "a no-org alert must not query any org's chats");
  assert.equal(calls.global, 1);
});

test("an org with no connected chats does NOT fall back to the global registry", async () => {
  // This is the crux of the fix: an empty org result must stay empty, not spill
  // over to the shared list (which would re-open the cross-tenant leak).
  const { deps, calls } = makeDeps({ orgChats: [], globalChats: ["ops-1"] });

  const result = await resolveTelegramChatIds("org-empty", deps);

  assert.deepEqual(result, []);
  assert.equal(calls.global, 0, "empty org must not fall back to the global registry");
});

test("resolved chat ids are de-duplicated and stripped of falsy values", async () => {
  const { deps } = makeDeps({ orgChats: ["a", "a", "", "b", "b"] });

  const result = await resolveTelegramChatIds("org-x", deps);

  assert.deepEqual(result, ["a", "b"]);
});
