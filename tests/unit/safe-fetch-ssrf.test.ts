import { test, before } from "node:test";
import assert from "node:assert/strict";

// Regression tests for SEC-008 — SSRF in the crawler fallback path.
//
// crawler.ts's fallbackCompanyResearch() fetched a user-controlled company
// domain directly with redirect:"follow", so an attacker could point it at
// cloud metadata (169.254.169.254), localhost, or internal IPs. It now routes
// through safeFetch(), the shared SSRF guard. These tests lock the guard's
// blocking behavior; safeFetch refuses a blocked host before it ever hits the
// network (assertSafeRequestUrl throws first) and forces redirect:"error" by
// construction.
//
// safe-fetch imports only ./sanitize (a pure module), so this is hermetic. We
// use literal IPs and special hostnames so no real DNS query is made.

let isBlockedIp: (ip: string) => boolean;
let assertSafeRequestUrl: (url: string, opts?: unknown) => Promise<string>;
let safeFetch: (url: string, init?: unknown, opts?: unknown) => Promise<Response>;

before(async () => {
  ({ isBlockedIp, assertSafeRequestUrl, safeFetch } = await import(
    "../../src/lib/safe-fetch.ts"
  ));
});

test("isBlockedIp blocks the cloud metadata IP and private/loopback ranges", () => {
  assert.equal(isBlockedIp("169.254.169.254"), true); // cloud metadata
  assert.equal(isBlockedIp("127.0.0.1"), true); // loopback
  assert.equal(isBlockedIp("10.1.2.3"), true); // 10.0.0.0/8
  assert.equal(isBlockedIp("172.16.0.1"), true); // 172.16.0.0/12 lower
  assert.equal(isBlockedIp("172.31.255.255"), true); // 172.16.0.0/12 upper
  assert.equal(isBlockedIp("192.168.1.1"), true); // 192.168.0.0/16
  assert.equal(isBlockedIp("0.0.0.0"), true); // 0.0.0.0/8
  assert.equal(isBlockedIp("100.64.0.1"), true); // CGNAT 100.64.0.0/10
  assert.equal(isBlockedIp("::1"), true); // IPv6 loopback
  assert.equal(isBlockedIp("fe80::1"), true); // IPv6 link-local
  assert.equal(isBlockedIp("fd00::1"), true); // IPv6 unique-local
  assert.equal(isBlockedIp("::ffff:127.0.0.1"), true); // v4-mapped loopback
});

test("isBlockedIp allows ordinary public addresses", () => {
  assert.equal(isBlockedIp("1.1.1.1"), false);
  assert.equal(isBlockedIp("8.8.8.8"), false);
  assert.equal(isBlockedIp("172.15.0.1"), false); // just below 172.16/12
  assert.equal(isBlockedIp("172.32.0.1"), false); // just above 172.16/12
  assert.equal(isBlockedIp("100.63.0.1"), false); // just below CGNAT
});

test("THE EXPLOIT: assertSafeRequestUrl rejects the metadata IP and private/internal hosts", async () => {
  await assert.rejects(
    () => assertSafeRequestUrl("http://169.254.169.254/latest/meta-data/"),
    /private|loopback/i,
  );
  await assert.rejects(
    () => assertSafeRequestUrl("http://127.0.0.1:8000/"),
    /private|loopback/i,
  );
  await assert.rejects(
    () => assertSafeRequestUrl("http://10.0.0.5/admin"),
    /private|loopback/i,
  );
  await assert.rejects(() => assertSafeRequestUrl("http://localhost/"), /internal/i);
  await assert.rejects(
    () => assertSafeRequestUrl("http://intranet.internal/"),
    /internal/i,
  );
});

test("assertSafeRequestUrl rejects dangerous schemes (stripped to empty by sanitizeUrl)", async () => {
  await assert.rejects(
    () => assertSafeRequestUrl("javascript:alert(1)"),
    /Invalid request URL/i,
  );
  await assert.rejects(
    () => assertSafeRequestUrl("file:///etc/passwd"),
    /Invalid request URL/i,
  );
});

test("SEC-A06: isBlockedIp blocks IPv4-mapped IPv6 in hex form + other embeddings/edges", () => {
  // The hex encoding of a v4-mapped address previously slipped the guard.
  assert.equal(isBlockedIp("::ffff:7f00:1"), true); // hex 127.0.0.1
  assert.equal(isBlockedIp("::ffff:7f00:0001"), true); // zero-padded
  assert.equal(isBlockedIp("::ffff:a9fe:a9fe"), true); // hex 169.254.169.254 (metadata)
  assert.equal(isBlockedIp("::ffff:0a00:0203"), true); // hex 10.0.2.3
  assert.equal(isBlockedIp("::ffff:c0a8:0101"), true); // hex 192.168.1.1
  assert.equal(isBlockedIp("[::ffff:7f00:1]"), true); // bracketed literal
  assert.equal(isBlockedIp("fe80::1%eth0"), true); // zone-id stripped
  assert.equal(isBlockedIp("224.0.0.1"), true); // multicast 224/4
  assert.equal(isBlockedIp("255.255.255.255"), true); // broadcast
  assert.equal(isBlockedIp("999.1.1.1"), true); // malformed octet → block
  // The v4-mapping itself is not what's blocked — a public mapped addr still passes.
  assert.equal(isBlockedIp("::ffff:8.8.8.8"), false); // dotted public
  assert.equal(isBlockedIp("::ffff:0808:0808"), false); // hex 8.8.8.8 public
});

test("assertSafeRequestUrl allows an ordinary public literal IP", async () => {
  const clean = await assertSafeRequestUrl("http://1.1.1.1/health");
  assert.equal(clean, "http://1.1.1.1/health");
});

test("safeFetch refuses a blocked host before making any request", async () => {
  // assertSafeRequestUrl throws inside safeFetch before fetch() runs, so no
  // packet ever leaves for the metadata endpoint.
  await assert.rejects(
    () => safeFetch("http://169.254.169.254/latest/meta-data/"),
    /private|loopback/i,
  );
});
