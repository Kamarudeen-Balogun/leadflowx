import { createClient } from '@/lib/supabase/server';
import { verifySessionCookie } from '@/lib/session';
import { cookies } from 'next/headers';

export interface AuthContext {
  userId: string;
  organizationId: string;
  userRole: string;
  userEmail: string;
  userName: string;
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('lfx_session');
  console.log('[Auth] Cookie:', sessionCookie ? `present (${sessionCookie.value.substring(0, 30)}...)` : 'missing');

  const session = verifySessionCookie(sessionCookie?.value);
  console.log('[Auth] Session:', session ? `userId=${session.userId}` : 'null');

  if (!session) return null;

  // Look up user record (separate queries to avoid RLS recursion)
  const supabase = await createClient();
  const { data: userRecord } = await supabase
    .from('users')
    .select('*')
    .eq('id', session.userId)
    .single();

  if (!userRecord) return null;

  const { data: orgRecord } = await supabase
    .from('organizations')
    .select('id, plan, trialEndsAt, maxLeads, maxEmailAccounts, maxSubAccounts')
    .eq('id', userRecord.organizationId)
    .single();

  if (!orgRecord) return null;

  return {
    userId: userRecord.id,
    organizationId: userRecord.organizationId,
    userRole: userRecord.role,
    userEmail: userRecord.email,
    userName: userRecord.name || '',
  };
}

export async function requireAuth(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    throw new Error('Unauthorized');
  }
  return ctx;
}
