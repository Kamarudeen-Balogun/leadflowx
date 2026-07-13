import { createAdminClient } from '@/lib/supabase/server';
import { verifySessionCookie } from '@/lib/session';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';

export interface AuthContext {
  userId: string;
  organizationId: string;
  organizationName: string;
  userRole: string;
  userEmail: string;
  userName: string;
  userJobRole: string | null;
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
      role: true,
      name: true,
      jobRole: true,
      organization: {
        select: {
          id: true,
          name: true,
          plan: true,
          trialEndsAt: true,
          maxLeads: true,
          maxEmailAccounts: true,
          maxSubAccounts: true
        }
      }
    }
  });

  if (!user) return null;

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
    organizationId: user.organizationId,
    organizationName: user.organization.name || '',
    userRole: user.role,
    userEmail: user.email,
    userName: user.name || '',
    userJobRole: user.jobRole,
  };
}

export async function requireAuth(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    throw new Error('Unauthorized');
  }
  return ctx;
}
