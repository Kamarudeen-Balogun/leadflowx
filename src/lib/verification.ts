/**
 * Verification Code Utilities
 * Secure server-side functions for managing verification codes
 */

import { prisma } from './prisma';

// ── Configuration ─────────────────────────────────────────────────────────────

const CODE_EXPIRY_MINUTES = 5;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 60;

// Check if rate limiting is disabled via environment variable
function isRateLimitingEnabled(): boolean {
  return process.env.RATE_LIMITING_ENABLED !== 'false';
}

export type VerificationType = 'signup' | 'password_reset' | 'email_change' | 'google_signup' | 'account_deletion';

// ── Code Generation ───────────────────────────────────────────────────────────

/**
 * Generate a secure 6-digit verification code
 * Uses Node.js crypto for server-side generation
 */
export function generateCode(): string {
  const crypto = require('crypto');
  // Generate a 6-digit code (100000-999999)
  const buffer = crypto.randomBytes(3);
  const num = buffer.readUIntBE(0, 3) % 900000;
  return String(100000 + num);
}

// ── Code Management ───────────────────────────────────────────────────────────

interface CreateCodeResult {
  success: boolean;
  code?: string;
  error?: string;
  cooldownRemaining?: number;
}

/**
 * Create a new verification code for an email
 * - Invalidates any existing unused codes for this email/type
 * - Enforces rate limiting (cooldown between resends)
 */
export async function createVerificationCode(
  email: string,
  type: VerificationType
): Promise<CreateCodeResult> {
  const normalizedEmail = email.toLowerCase().trim();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + CODE_EXPIRY_MINUTES * 60 * 1000);

  // Check for recent codes (rate limiting) - skip if rate limiting is disabled
  if (isRateLimitingEnabled()) {
    const recentCode = await prisma.verificationCode.findFirst({
      where: {
        email: normalizedEmail,
        type,
        createdAt: {
          gt: new Date(now.getTime() - RESEND_COOLDOWN_SECONDS * 1000),
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (recentCode) {
      const cooldownRemaining = Math.ceil(
        (RESEND_COOLDOWN_SECONDS * 1000 - (now.getTime() - recentCode.createdAt.getTime())) / 1000
      );
      return {
        success: false,
        error: `Please wait ${cooldownRemaining} seconds before requesting a new code`,
        cooldownRemaining,
      };
    }
  }

  // Invalidate existing unused codes
  await prisma.verificationCode.updateMany({
    where: {
      email: normalizedEmail,
      type,
      used: false,
    },
    data: { used: true },
  });

  // Generate new code
  const code = generateCode();

  // Store the new code
  await prisma.verificationCode.create({
    data: {
      email: normalizedEmail,
      code,
      type,
      expiresAt,
      maxAttempts: MAX_ATTEMPTS,
    },
  });

  return { success: true, code };
}

interface VerifyCodeResult {
  success: boolean;
  error?: string;
  attemptsRemaining?: number;
}

/**
 * Verify a verification code
 * - Checks expiration, attempts, and validity
 * - Marks code as used on success
 */
export async function verifyCode(
  email: string,
  code: string,
  type: VerificationType
): Promise<VerifyCodeResult> {
  const normalizedEmail = email.toLowerCase().trim();
  const normalizedCode = code.trim();
  const now = new Date();

  // Find the most recent valid code
  const verificationCode = await prisma.verificationCode.findFirst({
    where: {
      email: normalizedEmail,
      type,
      used: false,
      expiresAt: { gt: now },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!verificationCode) {
    return {
      success: false,
      error: 'No valid verification code found. Please request a new one.',
    };
  }

  // Check if max attempts exceeded
  if (verificationCode.attempts >= verificationCode.maxAttempts) {
    return {
      success: false,
      error: 'Too many failed attempts. Please request a new code.',
    };
  }

  // Increment attempts
  await prisma.verificationCode.update({
    where: { id: verificationCode.id },
    data: { attempts: verificationCode.attempts + 1 },
  });

  // Check if code matches
  if (verificationCode.code !== normalizedCode) {
    const attemptsRemaining = verificationCode.maxAttempts - verificationCode.attempts - 1;
    return {
      success: false,
      error: 'Invalid verification code',
      attemptsRemaining,
    };
  }

  // Mark as used
  await prisma.verificationCode.update({
    where: { id: verificationCode.id },
    data: { used: true },
  });

  return { success: true };
}

/**
 * Clean up expired verification codes
 * Should be called periodically (e.g., via cron job)
 */
export async function cleanupExpiredCodes(): Promise<number> {
  const result = await prisma.verificationCode.deleteMany({
    where: {
      OR: [
        { expiresAt: { lt: new Date() } },
        { used: true, createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } }, // Delete used codes older than 24h
      ],
    },
  });

  return result.count;
}

/**
 * Check if an email has a valid (unused, not expired) verification code
 */
export async function hasValidCode(email: string, type: VerificationType): Promise<boolean> {
  const count = await prisma.verificationCode.count({
    where: {
      email: email.toLowerCase().trim(),
      type,
      used: false,
      expiresAt: { gt: new Date() },
    },
  });

  return count > 0;
}

/**
 * Get the most recent verification code for an email (for debugging/testing only)
 */
export async function getLatestCode(email: string, type: VerificationType): Promise<string | null> {
  if (process.env.NODE_ENV === 'production') {
    return null; // Don't expose codes in production
  }

  const code = await prisma.verificationCode.findFirst({
    where: {
      email: email.toLowerCase().trim(),
      type,
      used: false,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
    select: { code: true },
  });

  return code?.code || null;
}