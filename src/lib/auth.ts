import { createAdminClient } from '@/lib/supabase/server';
import { verifySessionCookie } from '@/lib/session';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';

export interface AuthContext {
  userId: string;
  organizationId: string;
  organizationName: string;
  /**
   * The caller's role WITHIN the active workspace (owner/admin/member/viewer).
   * Org-scoped — correct for team/branding/workspace decisions, but it must
   * NEVER gate platform-wide privileges. Use `isPlatformAdmin` for those.
   */
  userRole: string;
  /**
   * Platform-level admin, derived from the PERSISTENT `User.role` — independent
   * of any org membership. This is the ONLY signal that may gate platform-wide
   * privileges (admin panel, billing/credit bypass). Deriving platform-admin
   * from the org-scoped `userRole` let any org-admin teammate escalate to
   * platform god-mode (SEC-001), so the two are kept distinct.
   */
  isPlatformAdmin: boolean;
  userEmail: string;
  userName: string;
  userJobRole: string | null;
  /** The user's home/personal org (User.organizationId), distinct from the active one. */
  homeOrganizationId: string;
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('lfx_session');

  const session = await verifySessionCookie(sessionCookie?.value);

  if (!session) return null;

  // First check if user exists in Prisma database
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      email: true,
      organizationId: true,
      activeOrganizationId: true,
      role: true,
      name: true,
      jobRole: true,
      sessionEpoch: true,
      memberships: {
        select: {
          organizationId: true,
          role: true,
          title: true,
          organization: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!user) return null;

  // SEC-A15: enforce session revocation. The cookie carries the epoch that was
  // current when it was minted; logout and password-reset bump User.sessionEpoch,
  // so a cookie whose epoch is behind the stored value (e.g. a copy taken before
  // revocation) no longer authenticates. Cookies minted before this feature
  // carry no epoch → treated as 0, matching the default, so live sessions
  // survived the rollout without a forced re-login.
  if ((session.epoch ?? 0) !== user.sessionEpoch) return null;

  // Resolve the effective workspace from the user's memberships (multi-workspace).
  // Prefer the active membership; fall back to the first membership; finally fall
  // back to the legacy home org so users predating the backfill still resolve.
  const activeMembership =
    user.memberships.find((m) => m.organizationId === user.activeOrganizationId) ??
    user.memberships[0] ??
    null;

  const effectiveOrgId = activeMembership?.organizationId ?? user.organizationId;
  const effectiveRole = activeMembership?.role ?? user.role;
  let effectiveOrgName = activeMembership?.organization.name ?? "";

  // Home org name lookup only when we fell back off the membership path.
  if (!activeMembership) {
    const homeOrg = await prisma.organization.findUnique({
      where: { id: user.organizationId },
      select: { name: true },
    });
    effectiveOrgName = homeOrg?.name ?? "";
  }

  // Also verify user still exists in Supabase auth (prevents using sessions for deleted users)
  // Wrap in try-catch to handle SSL/network errors gracefully
  try {
    const supabase = await createAdminClient();
    const { data: supabaseUser, error } = await supabase.auth.admin.getUserById(session.userId);

    if (error || !supabaseUser) {
      // User doesn't exist in Supabase auth, clear the session
      console.warn('[Auth] User not found in Supabase auth, clearing session');
      return null;
    }
  } catch (sslError: any) {
    // Handle SSL/network errors gracefully
    // Log the error but don't fail the auth check
    // This allows the app to work even when Supabase SSL connections fail
    console.warn('[Auth] SSL/Network error checking Supabase user:', sslError.message);
    // Continue with auth since user exists in Prisma database
    // The session cookie is still valid and the user exists in the database
  }

  return {
    userId: user.id,
    organizationId: effectiveOrgId,
    organizationName: effectiveOrgName,
    userRole: effectiveRole,
    // Platform-admin is the PERSISTENT User.role, never the org-scoped
    // membership role — an org-admin teammate must not inherit platform
    // privileges (SEC-001).
    isPlatformAdmin: user.role === 'admin',
    userEmail: user.email,
    userName: user.name || '',
    // When operating inside a JOINED workspace, the user's "job role" is the
    // office title the admin assigned on their membership — not their personal
    // home-org jobRole. Fall back to the personal jobRole (home workspace, or a
    // membership with no title set).
    userJobRole: activeMembership?.title ?? user.jobRole,
    homeOrganizationId: user.organizationId,
  };
}

export async function requireAuth(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    throw new Error('Unauthorized');
  }
  return ctx;
}
